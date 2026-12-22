from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import (
    User,
    Farm,
    Crop,
    SoilInformation,
    CropScan,
    AllocationPlan,
    Notification,
    CropKnowledge,
)
from ..schemas import FarmUpdateRequest, SoilUpdateRequest, CropCreateRequest, CropUpdateRequest
from ..auth import get_current_user
from ..services.weather_service import fetch_weather_for_location

router = APIRouter(prefix="/api/farm", tags=["Farm & Dashboard"])


def _get_or_create_farm(db: Session, user: User) -> Farm:
    farm = db.query(Farm).filter(Farm.user_id == user.id).first()
    if not farm:
        farm = Farm(
            user_id=user.id,
            name=f"{user.full_name.split()[0]}'s Smart Farm",
            state=user.state,
            district=user.district,
            village=user.village,
            total_area_acres=user.total_land_area or 5.0,
            soil_type=user.soil_type or "Black Cotton Soil (Vertisol)",
            available_water_liters=200000.0,
            remaining_budget_inr=30000.0,
        )
        db.add(farm)
        db.commit()
        db.refresh(farm)
    return farm


@router.get("/dashboard")
async def get_farmer_dashboard(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = _get_or_create_farm(db, current_user)
    crops = db.query(Crop).filter(Crop.farm_id == farm.id).all()
    soil = db.query(SoilInformation).filter(SoilInformation.farm_id == farm.id).first()
    recent_scans = (
        db.query(CropScan)
        .filter(CropScan.user_id == current_user.id)
        .order_by(CropScan.created_at.desc())
        .limit(5)
        .all()
    )
    recent_plans = (
        db.query(AllocationPlan)
        .filter(AllocationPlan.user_id == current_user.id)
        .order_by(AllocationPlan.created_at.desc())
        .limit(5)
        .all()
    )
    notifications = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .limit(8)
        .all()
    )
    unread_count = db.query(Notification).filter(Notification.user_id == current_user.id, Notification.is_read == False).count()

    location_str = f"{farm.village}, {farm.district}, {farm.state}"
    weather = await fetch_weather_for_location(f"{farm.district}, {farm.state}")

    total_cultivated = round(sum(c.area_acres for c in crops), 2) if crops else farm.total_area_acres
    scans_total = db.query(CropScan).filter(CropScan.user_id == current_user.id).count()
    plans_total = db.query(AllocationPlan).filter(AllocationPlan.user_id == current_user.id).count()

    # Determine overall crop health summary
    health_issues = [
        s.diagnosis.primary_cause
        for s in recent_scans
        if s.diagnosis and s.diagnosis.primary_category != "Healthy Crop"
    ]
    health_status = health_issues[0] if health_issues else "Good / Monitored"

    recommendations = []
    if recent_scans and recent_scans[0].diagnosis:
        d = recent_scans[0].diagnosis
        recommendations.append(d.agribalance_signal_json.get("tradeoff_note", "Review your latest CropSense scan."))
    if weather["rainfall_probability_pct"] >= 50:
        recommendations.append(f"High rain chance ({weather['rainfall_probability_pct']}%) in {farm.district}: defer non-urgent irrigation.")
    elif weather["temperature_c"] >= 33:
        recommendations.append(f"High temperature ({weather['temperature_c']}°C): irrigate during early morning/evening and consider mulching.")
    if not recommendations:
        recommendations.append("Keep recording regular CropSense scans and review AgriBalance allocation before each irrigation cycle.")

    return {
        "farm": {
            "id": farm.id,
            "name": farm.name,
            "location": location_str,
            "state": farm.state,
            "district": farm.district,
            "village": farm.village,
            "total_area_acres": farm.total_area_acres,
            "soil_type": farm.soil_type,
            "irrigation_source": farm.irrigation_source,
            "available_water_liters": farm.available_water_liters,
            "remaining_budget_inr": farm.remaining_budget_inr,
        },
        "soil": {
            "soil_type": soil.soil_type if soil else farm.soil_type,
            "ph_level": soil.ph_level if soil else 7.1,
            "moisture_pct": soil.moisture_pct if soil else 35.0,
            "organic_carbon_pct": soil.organic_carbon_pct if soil else 0.55,
            "nitrogen_level": soil.nitrogen_level if soil else "Medium",
            "phosphorus_level": soil.phosphorus_level if soil else "Medium",
            "potassium_level": soil.potassium_level if soil else "Adequate",
            "notes": soil.notes if soil else "",
        },
        "stats": {
            "total_cultivated_land": total_cultivated,
            "registered_crops_count": len(crops),
            "available_water_liters": farm.available_water_liters,
            "remaining_budget_inr": farm.remaining_budget_inr,
            "crop_health_status": health_status,
            "total_crop_scans": scans_total,
            "active_allocation_plans": plans_total,
            "pending_alerts": unread_count,
        },
        "weather": weather,
        "crops": [
            {
                "id": c.id,
                "crop_name": c.crop_name,
                "variety": c.variety,
                "area_acres": c.area_acres,
                "growth_stage": c.growth_stage,
                "water_requirement_liters": c.water_requirement_liters,
                "budget_requirement_inr": c.budget_requirement_inr,
                "priority": c.priority,
                "health_status": c.health_status,
                "sowing_date": c.sowing_date,
            }
            for c in crops
        ],
        "recent_scans": [
            {
                "id": s.id,
                "crop_name": s.crop_name,
                "plant_part": s.plant_part,
                "image_path": s.image_path,
                "is_demo": s.is_demo,
                "created_at": s.created_at.isoformat(),
                "primary_cause": s.diagnosis.primary_cause if s.diagnosis else "Pending",
                "primary_category": s.diagnosis.primary_category if s.diagnosis else "Unknown",
                "primary_confidence": s.diagnosis.primary_confidence if s.diagnosis else 0,
                "is_uncertain": s.diagnosis.is_uncertain if s.diagnosis else False,
            }
            for s in recent_scans
        ],
        "recent_plans": [
            {
                "id": p.id,
                "scenario_name": p.scenario_name,
                "total_water_used": p.total_water_used,
                "total_water_available": p.total_water_available,
                "total_budget_used": p.total_budget_used,
                "total_budget_available": p.total_budget_available,
                "unmet_water_total": p.unmet_water_total,
                "intelligence_loop_summary": p.intelligence_loop_summary,
                "is_demo": p.is_demo,
                "created_at": p.created_at.isoformat(),
            }
            for p in recent_plans
        ],
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "category": n.category,
                "is_read": n.is_read,
                "action_link": n.action_link,
                "created_at": n.created_at.isoformat(),
            }
            for n in notifications
        ],
        "recommendations": recommendations,
    }


@router.put("/details")
def update_farm_details(
    payload: FarmUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = _get_or_create_farm(db, current_user)
    for field in ("name", "state", "district", "village", "total_area_acres", "soil_type", "irrigation_source", "available_water_liters", "remaining_budget_inr"):
        val = getattr(payload, field)
        if val is not None:
            setattr(farm, field, val)
    db.commit()
    db.refresh(farm)
    return {"message": "Farm details updated.", "farm_id": farm.id}


@router.put("/soil")
def update_soil_info(
    payload: SoilUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = _get_or_create_farm(db, current_user)
    soil = db.query(SoilInformation).filter(SoilInformation.farm_id == farm.id).first()
    if not soil:
        soil = SoilInformation(farm_id=farm.id, user_id=current_user.id)
        db.add(soil)
    for field in ("soil_type", "ph_level", "moisture_pct", "organic_carbon_pct", "nitrogen_level", "phosphorus_level", "potassium_level", "notes"):
        val = getattr(payload, field)
        if val is not None:
            setattr(soil, field, val)
    db.commit()
    return {"message": "Soil information saved."}


@router.get("/crops")
def list_crops(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    farm = _get_or_create_farm(db, current_user)
    crops = db.query(Crop).filter(Crop.farm_id == farm.id).all()
    knowledge = db.query(CropKnowledge).all()
    return {
        "crops": [
            {
                "id": c.id,
                "crop_name": c.crop_name,
                "variety": c.variety,
                "area_acres": c.area_acres,
                "growth_stage": c.growth_stage,
                "water_requirement_liters": c.water_requirement_liters,
                "budget_requirement_inr": c.budget_requirement_inr,
                "priority": c.priority,
                "health_status": c.health_status,
                "sowing_date": c.sowing_date,
            }
            for c in crops
        ],
        "crop_reference": [
            {
                "crop_name": k.crop_name,
                "water_per_acre_liters": k.water_per_acre_liters,
                "budget_per_acre_inr": k.budget_per_acre_inr,
                "optimal_temp_range": k.optimal_temp_range,
                "sensitive_stages": k.sensitive_stages,
                "drought_tolerance": k.drought_tolerance,
            }
            for k in knowledge
        ],
    }


@router.post("/crops")
def add_crop(
    payload: CropCreateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    farm = _get_or_create_farm(db, current_user)
    crop = Crop(
        farm_id=farm.id,
        user_id=current_user.id,
        crop_name=payload.crop_name.strip(),
        variety=payload.variety,
        area_acres=payload.area_acres,
        growth_stage=payload.growth_stage,
        water_requirement_liters=payload.water_requirement_liters,
        budget_requirement_inr=payload.budget_requirement_inr,
        priority=payload.priority,
        health_status=payload.health_status,
        sowing_date=payload.sowing_date,
    )
    db.add(crop)
    db.commit()
    db.refresh(crop)
    return {"message": "Crop added to farm.", "id": crop.id}


@router.put("/crops/{crop_id}")
def update_crop(
    crop_id: int,
    payload: CropUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id, Crop.user_id == current_user.id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop record not found.")
    for field in ("crop_name", "variety", "area_acres", "growth_stage", "water_requirement_liters", "budget_requirement_inr", "priority", "health_status"):
        val = getattr(payload, field)
        if val is not None:
            setattr(crop, field, val)
    db.commit()
    return {"message": "Crop updated."}


@router.delete("/crops/{crop_id}")
def delete_crop(
    crop_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    crop = db.query(Crop).filter(Crop.id == crop_id, Crop.user_id == current_user.id).first()
    if not crop:
        raise HTTPException(status_code=404, detail="Crop record not found.")
    db.delete(crop)
    db.commit()
    return {"message": "Crop removed."}


@router.get("/notifications")
def list_notifications(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    items = (
        db.query(Notification)
        .filter(Notification.user_id == current_user.id)
        .order_by(Notification.created_at.desc())
        .all()
    )
    return {
        "notifications": [
            {
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "category": n.category,
                "is_read": n.is_read,
                "action_link": n.action_link,
                "created_at": n.created_at.isoformat(),
            }
            for n in items
        ]
    }


@router.post("/notifications/{notif_id}/read")
def mark_notification_read(
    notif_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    n = db.query(Notification).filter(Notification.id == notif_id, Notification.user_id == current_user.id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Notification not found.")
    n.is_read = True
    db.commit()
    return {"message": "Marked as read."}
