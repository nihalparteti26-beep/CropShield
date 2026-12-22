from sqlalchemy.orm import Session
from ..models import User, Reward, Badge, Notification, CropScan, AllocationPlan


BADGE_DEFINITIONS = [
    ("WATER_SAVER", "Water Saver", "Optimised water allocation with AgriBalance LP Engine"),
    ("HEALTHY_HARVEST", "Healthy Harvest", "Completed 2+ crop health scans with CropSense AI"),
    ("SMART_FARMER", "Smart Farmer", "Used the Crop-to-Resource Intelligence Loop"),
    ("AGRI_LEARNER", "Agri Learner", "Completed an educational smart farming quiz"),
    ("CROP_GUARDIAN", "Crop Guardian", "Submitted real outcome feedback or community guidance"),
    ("SUSTAINABLE_FARMER", "Sustainable Farmer", "Reached 150+ Green Points in CropShield"),
]


def award_points(
    db: Session,
    user: User,
    points: int,
    action_type: str,
    description: str,
) -> dict:
    reward = Reward(
        user_id=user.id,
        points=points,
        action_type=action_type,
        description=description,
    )
    db.add(reward)
    user.green_points = (user.green_points or 0) + points
    db.flush()

    newly_unlocked = _evaluate_badges(db, user, action_type)
    db.commit()
    return {"points_awarded": points, "total_points": user.green_points, "new_badges": newly_unlocked}


def _evaluate_badges(db: Session, user: User, latest_action: str) -> list:
    existing_codes = {b.badge_code for b in db.query(Badge).filter(Badge.user_id == user.id).all()}
    unlocked = []

    scans_count = db.query(CropScan).filter(CropScan.user_id == user.id).count()
    plans_count = db.query(AllocationPlan).filter(AllocationPlan.user_id == user.id).count()

    checks = {
        "WATER_SAVER": plans_count >= 1 or latest_action == "agribalance_optimise",
        "HEALTHY_HARVEST": scans_count >= 2,
        "SMART_FARMER": latest_action == "intelligence_loop" or (scans_count >= 1 and plans_count >= 1),
        "AGRI_LEARNER": latest_action == "quiz_completed",
        "CROP_GUARDIAN": latest_action in ("review_submitted", "community_post"),
        "SUSTAINABLE_FARMER": (user.green_points or 0) >= 150,
    }

    for code, name, desc in BADGE_DEFINITIONS:
        if checks.get(code) and code not in existing_codes:
            badge = Badge(
                user_id=user.id,
                badge_code=code,
                badge_name=name,
                badge_description=desc,
            )
            db.add(badge)
            db.add(
                Notification(
                    user_id=user.id,
                    title=f"Achievement Unlocked: {name}!",
                    message=f"You earned the '{name}' badge: {desc}",
                    category="reward",
                    action_link="/rewards",
                )
            )
            unlocked.append(name)
    return unlocked
