from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import (
    User,
    CropScan,
    AllocationPlan,
    ExpertVerification,
    CommunityPost,
    Review,
    CropKnowledge,
    AppSetting,
    Notification,
)
from ..schemas import AdminCropKnowledgeUpdate, AdminSettingUpdate
from ..auth import require_roles

router = APIRouter(prefix="/api/admin", tags=["Administrator Panel"])


@router.get("/overview")
def get_admin_overview(
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    farmers_count = db.query(User).filter(User.role == "farmer").count()
    experts_count = db.query(User).filter(User.role == "expert").count()
    scans_count = db.query(CropScan).count()
    plans_count = db.query(AllocationPlan).count()
    pending_reviews = db.query(ExpertVerification).filter(ExpertVerification.status == "pending").count()
    posts_count = db.query(CommunityPost).count()
    reviews_count = db.query(Review).count()

    users = db.query(User).order_by(User.created_at.desc()).all()
    posts = db.query(CommunityPost).order_by(CommunityPost.created_at.desc()).all()
    reviews = db.query(Review).order_by(Review.created_at.desc()).all()
    crop_knowledge = db.query(CropKnowledge).order_by(CropKnowledge.crop_name.asc()).all()
    settings = db.query(AppSetting).all()

    return {
        "stats": {
            "total_farmers": farmers_count,
            "total_experts": experts_count,
            "total_scans": scans_count,
            "total_plans": plans_count,
            "pending_expert_reviews": pending_reviews,
            "community_posts": posts_count,
            "total_reviews": reviews_count,
        },
        "users": [
            {
                "id": u.id,
                "full_name": u.full_name,
                "mobile_number": u.mobile_number,
                "email": u.email,
                "role": u.role,
                "location": f"{u.district}, {u.state}",
                "total_land_area": u.total_land_area,
                "green_points": u.green_points,
                "is_active": u.is_active,
            }
            for u in users
        ],
        "posts": [
            {
                "id": p.id,
                "title": p.title,
                "crop_name": p.crop_name,
                "category": p.category,
                "likes_count": p.likes_count,
                "is_moderated": p.is_moderated,
            }
            for p in posts
        ],
        "reviews": [
            {
                "id": r.id,
                "target_type": r.target_type,
                "rating": r.rating,
                "comment": r.comment,
                "ai_prediction_correct": r.ai_prediction_correct,
                "actual_outcome": r.actual_outcome,
                "expert_verified": r.expert_verified,
                "is_approved": r.is_approved,
            }
            for r in reviews
        ],
        "crop_knowledge": [
            {
                "id": k.id,
                "crop_name": k.crop_name,
                "water_per_acre_liters": k.water_per_acre_liters,
                "budget_per_acre_inr": k.budget_per_acre_inr,
                "optimal_temp_range": k.optimal_temp_range,
                "sensitive_stages": k.sensitive_stages,
                "drought_tolerance": k.drought_tolerance,
                "notes": k.notes,
            }
            for k in crop_knowledge
        ],
        "settings": [
            {"key": s.key, "value": s.value, "description": s.description}
            for s in settings
        ],
    }


@router.post("/users/{user_id}/toggle-active")
def toggle_user_active(
    user_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.id == user_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found.")
    if u.id == current_user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate yourself.")
    u.is_active = not u.is_active
    db.commit()
    return {"is_active": u.is_active}


@router.post("/posts/{post_id}/toggle-moderate")
def toggle_moderate_post(
    post_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    p = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Post not found.")
    p.is_moderated = not p.is_moderated
    db.commit()
    return {"is_moderated": p.is_moderated}


@router.post("/reviews/{review_id}/toggle-approve")
def toggle_approve_review(
    review_id: int,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    r = db.query(Review).filter(Review.id == review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found.")
    r.is_approved = not r.is_approved
    db.commit()
    return {"is_approved": r.is_approved}


@router.post("/reviews/{review_id}/verify-outcome")
def mark_review_expert_verified(
    review_id: int,
    current_user: User = Depends(require_roles("admin", "expert")),
    db: Session = Depends(get_db),
):
    r = db.query(Review).filter(Review.id == review_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Review not found.")
    r.expert_verified = not r.expert_verified
    db.commit()
    return {"expert_verified": r.expert_verified}


@router.post("/crop-knowledge")
def upsert_crop_knowledge(
    payload: AdminCropKnowledgeUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    k = db.query(CropKnowledge).filter(CropKnowledge.crop_name.ilike(payload.crop_name.strip())).first()
    if not k:
        k = CropKnowledge(crop_name=payload.crop_name.strip())
        db.add(k)
    k.water_per_acre_liters = payload.water_per_acre_liters
    k.budget_per_acre_inr = payload.budget_per_acre_inr
    k.optimal_temp_range = payload.optimal_temp_range
    k.sensitive_stages = payload.sensitive_stages
    k.drought_tolerance = payload.drought_tolerance
    k.notes = payload.notes
    db.commit()
    return {"message": "Crop knowledge updated."}


@router.post("/settings")
def update_setting(
    payload: AdminSettingUpdate,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    s = db.query(AppSetting).filter(AppSetting.key == payload.key).first()
    if not s:
        s = AppSetting(key=payload.key, value=payload.value, description=payload.description)
        db.add(s)
    else:
        s.value = payload.value
        if payload.description:
            s.description = payload.description
    db.commit()
    return {"message": "Setting updated."}


@router.post("/broadcast")
def broadcast_notification(
    title: str,
    message: str,
    current_user: User = Depends(require_roles("admin")),
    db: Session = Depends(get_db),
):
    farmers = db.query(User).filter(User.role == "farmer").all()
    for f in farmers:
        db.add(
            Notification(
                user_id=f.id,
                title=title,
                message=message,
                category="system",
            )
        )
    db.commit()
    return {"message": f"Notification sent to {len(farmers)} farmers."}
