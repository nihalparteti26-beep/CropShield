from fastapi import APIRouter, Depends, HTTPException
from datetime import timedelta
from pathlib import Path
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, CropScan, ExpertVerification, Notification, SoilInformation, Farm
from ..schemas import ExpertReviewSubmit
from ..auth import require_roles, create_access_token

router = APIRouter(prefix="/api/expert", tags=["Agricultural Expert Dashboard"])


@router.get("/cases")
def list_expert_cases(
    status_filter: str = "all",
    current_user: User = Depends(require_roles("expert", "admin")),
    db: Session = Depends(get_db),
):
    q = db.query(ExpertVerification).order_by(ExpertVerification.updated_at.desc())
    if status_filter != "all":
        q = q.filter(ExpertVerification.status == status_filter)
    cases = q.all()

    out = []
    for ev in cases:
        scan = ev.scan
        if not scan:
            continue
        farmer = db.query(User).filter(User.id == scan.user_id).first()
        soil = db.query(SoilInformation).filter(SoilInformation.user_id == scan.user_id).first()
        diag = scan.diagnosis
        image_token = create_access_token(
            {"sub": str(current_user.id), "role": current_user.role, "scope": "crop_image"},
            expires_delta=timedelta(minutes=15),
        )
        image_path = f"/api/cropsense/image/{Path(scan.image_path).name}?token={image_token}" if scan.image_path else None
        out.append({
            "verification_id": ev.id,
            "scan_id": scan.id,
            "status": ev.status,
            "verified_diagnosis": ev.verified_diagnosis,
            "expert_comments": ev.expert_comments,
            "recommended_actions": ev.recommended_actions,
            "resource_adjustment_advice": ev.resource_adjustment_advice,
            "updated_at": ev.updated_at.isoformat() if ev.updated_at else None,
            "farmer": {
                "name": farmer.full_name if farmer else "Farmer",
                "location": f"{farmer.village}, {farmer.district}, {farmer.state}" if farmer else scan.farm_location,
                "land_area": farmer.total_land_area if farmer else None,
            },
            "soil": {
                "soil_type": soil.soil_type if soil else scan.soil_type,
                "ph_level": soil.ph_level if soil else None,
                "moisture_pct": soil.moisture_pct if soil else None,
                "nitrogen_level": soil.nitrogen_level if soil else None,
            },
            "scan": {
                "crop_name": scan.crop_name,
                "plant_part": scan.plant_part,
                "growth_stage": scan.growth_stage,
                "recent_rainfall_mm": scan.recent_rainfall_mm,
                "recent_irrigation": scan.recent_irrigation,
                "weather_conditions": scan.weather_conditions,
                "visible_symptoms": scan.visible_symptoms,
                "image_path": image_path,
                "created_at": scan.created_at.isoformat() if scan.created_at else None,
            },
            "ai_prediction": {
                "primary_cause": diag.primary_cause,
                "primary_confidence": diag.primary_confidence,
                "is_uncertain": diag.is_uncertain,
                "uncertainty_reasons": diag.uncertainty_reasons_json,
                "top_causes": diag.top_causes_json,
                "model_mode": diag.model_mode,
            }
            if diag
            else None,
        })
    return {"cases": out}


@router.post("/cases/{scan_id}/review")
def submit_expert_review(
    scan_id: int,
    payload: ExpertReviewSubmit,
    current_user: User = Depends(require_roles("expert", "admin")),
    db: Session = Depends(get_db),
):
    ev = db.query(ExpertVerification).filter(ExpertVerification.scan_id == scan_id).first()
    if not ev:
        scan = db.query(CropScan).filter(CropScan.id == scan_id).first()
        if not scan:
            raise HTTPException(status_code=404, detail="Crop scan not found.")
        ev = ExpertVerification(scan_id=scan.id)
        db.add(ev)

    ev.expert_id = current_user.id
    ev.status = payload.status
    ev.verified_diagnosis = payload.verified_diagnosis.strip()
    ev.expert_comments = payload.expert_comments.strip()
    ev.recommended_actions = payload.recommended_actions.strip()
    ev.resource_adjustment_advice = payload.resource_adjustment_advice.strip()

    scan = db.query(CropScan).filter(CropScan.id == scan_id).first()
    if scan:
        db.add(
            Notification(
                user_id=scan.user_id,
                title=f"Expert Review Completed for {scan.crop_name}",
                message=f"{current_user.full_name} verified diagnosis: {ev.verified_diagnosis}. {ev.recommended_actions[:120]}",
                category="expert",
                action_link="/history",
            )
        )
    db.commit()
    return {"message": "Expert verification submitted and farmer notified."}
