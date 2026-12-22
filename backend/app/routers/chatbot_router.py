from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Farm, Crop, CropScan, AllocationPlan, ChatHistory
from ..schemas import ChatMessageRequest
from ..auth import get_current_user
from ..services.chatbot_service import generate_chatbot_reply
from ..services.weather_service import fetch_weather_for_location

router = APIRouter(prefix="/api/chatbot", tags=["Kisan Saathi AI"])


@router.post("/message")
async def send_chat_message(
    payload: ChatMessageRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
    crops = db.query(Crop).filter(Crop.user_id == current_user.id).all()
    latest_scan = (
        db.query(CropScan)
        .filter(CropScan.user_id == current_user.id)
        .order_by(CropScan.created_at.desc())
        .first()
    )
    latest_plan = (
        db.query(AllocationPlan)
        .filter(AllocationPlan.user_id == current_user.id)
        .order_by(AllocationPlan.created_at.desc())
        .first()
    )
    weather = await fetch_weather_for_location(f"{current_user.district}, {current_user.state}")

    context = {
        "farmer_name": current_user.full_name,
        "location": f"{current_user.village}, {current_user.district}, {current_user.state}",
        "available_water_liters": farm.available_water_liters if farm else 0,
        "remaining_budget_inr": farm.remaining_budget_inr if farm else 0,
        "crops": [
            {"crop_name": c.crop_name, "area_acres": c.area_acres, "growth_stage": c.growth_stage}
            for c in crops
        ],
        "latest_scan": {
            "crop_name": latest_scan.crop_name,
            "primary_cause": latest_scan.diagnosis.primary_cause,
            "primary_confidence": latest_scan.diagnosis.primary_confidence,
            "is_uncertain": latest_scan.diagnosis.is_uncertain,
            "tradeoff_note": latest_scan.diagnosis.agribalance_signal_json.get("tradeoff_note", ""),
        }
        if (latest_scan and latest_scan.diagnosis)
        else None,
        "latest_plan": {
            "scenario_name": latest_plan.scenario_name,
            "total_water_used": latest_plan.total_water_used,
            "total_budget_used": latest_plan.total_budget_used,
            "intelligence_loop_summary": latest_plan.intelligence_loop_summary,
        }
        if latest_plan
        else None,
        "weather": {
            "temperature_c": weather["temperature_c"],
            "humidity_pct": weather["humidity_pct"],
            "rainfall_probability_pct": weather["rainfall_probability_pct"],
            "condition_text": weather["condition_text"],
        },
    }

    user_entry = ChatHistory(
        user_id=current_user.id,
        session_id=payload.session_id,
        sender="user",
        message=payload.message,
        language=payload.language,
        voice_input=payload.voice_input,
        context_snapshot_json=context,
        model_mode="user_prompt",
    )
    db.add(user_entry)

    ai_result = await generate_chatbot_reply(payload.message, payload.language, context)

    bot_entry = ChatHistory(
        user_id=current_user.id,
        session_id=payload.session_id,
        sender="assistant",
        message=ai_result["reply"],
        language=payload.language,
        voice_input=False,
        context_snapshot_json={"is_demo": ai_result["is_demo"]},
        model_mode=ai_result["model_mode"],
    )
    db.add(bot_entry)
    db.commit()
    db.refresh(bot_entry)

    return {
        "reply": ai_result["reply"],
        "model_mode": ai_result["model_mode"],
        "is_demo": ai_result["is_demo"],
        "message_id": bot_entry.id,
        "created_at": bot_entry.created_at.isoformat(),
    }


@router.get("/history")
def get_chat_history(
    session_id: str = "default",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    items = (
        db.query(ChatHistory)
        .filter(ChatHistory.user_id == current_user.id, ChatHistory.session_id == session_id)
        .order_by(ChatHistory.created_at.asc())
        .all()
    )
    return {
        "messages": [
            {
                "id": m.id,
                "sender": m.sender,
                "message": m.message,
                "language": m.language,
                "voice_input": m.voice_input,
                "model_mode": m.model_mode,
                "created_at": m.created_at.isoformat() if m.created_at else None,
            }
            for m in items
        ]
    }


@router.delete("/history")
def clear_chat_history(
    session_id: str = "default",
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    db.query(ChatHistory).filter(
        ChatHistory.user_id == current_user.id, ChatHistory.session_id == session_id
    ).delete()
    db.commit()
    return {"message": "Chat history cleared."}
