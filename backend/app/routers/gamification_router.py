from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Reward, Badge, CropScan, AllocationPlan
from ..schemas import QuizSubmitRequest
from ..auth import get_current_user
from ..services.gamification_service import BADGE_DEFINITIONS, award_points

router = APIRouter(prefix="/api/rewards", tags=["Gamification & Rewards"])

EDUCATIONAL_QUIZZES = [
    {
        "id": "quiz_fungal_water",
        "question": "If CropSense AI detects Fungal Leaf Spot on your wheat crop, what should you do with irrigation?",
        "options": [
            "Flood the field immediately with extra water",
            "Avoid overhead watering, moderate irrigation, and improve drainage",
            "Spray unverified pesticides without checking",
        ],
        "correct_index": 1,
        "explanation": "Excess moisture and overhead splash accelerate fungal spores. Moderating irrigation and improving airflow reduces spread.",
        "points": 25,
    },
    {
        "id": "quiz_drought_priority",
        "question": "During a drought with limited water, which growth stage usually receives highest irrigation protection in AgriBalance?",
        "options": [
            "Flowering / Grain or Pod Filling stage",
            "Late dry maturity stage just before harvest",
            "Splitting water equally without checking stage",
        ],
        "correct_index": 0,
        "explanation": "Water stress during Flowering and Grain/Pod Filling causes the steepest yield loss, so LP optimisation protects those stages first.",
        "points": 25,
    },
    {
        "id": "quiz_mulching",
        "question": "How does organic residue mulching help during heat stress?",
        "options": [
            "It increases soil evaporation",
            "It lowers soil temperature and cuts evaporation loss",
            "It blocks rainwater from entering soil",
        ],
        "correct_index": 1,
        "explanation": "Mulching shades the soil surface, reduces moisture evaporation by 25-35%, and cools the root zone.",
        "points": 25,
    },
]


@router.get("/overview")
def get_rewards_overview(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rewards = (
        db.query(Reward)
        .filter(Reward.user_id == current_user.id)
        .order_by(Reward.created_at.desc())
        .all()
    )
    user_badges = db.query(Badge).filter(Badge.user_id == current_user.id).all()
    earned_codes = {b.badge_code: b.awarded_at.isoformat() if b.awarded_at else None for b in user_badges}

    all_badges = [
        {
            "code": code,
            "name": name,
            "description": desc,
            "unlocked": code in earned_codes,
            "awarded_at": earned_codes.get(code),
        }
        for code, name, desc in BADGE_DEFINITIONS
    ]

    scans_count = db.query(CropScan).filter(CropScan.user_id == current_user.id).count()
    plans_count = db.query(AllocationPlan).filter(AllocationPlan.user_id == current_user.id).count()

    challenges = [
        {
            "id": "daily_scan",
            "type": "Daily Challenge",
            "title": "Scan 1 crop leaf with CropSense AI",
            "points": 20,
            "completed": scans_count >= 1,
        },
        {
            "id": "weekly_optimise",
            "type": "Weekly Challenge",
            "title": "Run a Drought vs Normal Scenario comparison in AgriBalance",
            "points": 25,
            "completed": plans_count >= 1,
        },
        {
            "id": "weekly_quiz",
            "type": "Weekly Challenge",
            "title": "Complete a Smart Farming Educational Quiz",
            "points": 25,
            "completed": any(r.action_type == "quiz_completed" for r in rewards),
        },
    ]

    leaderboard_users = (
        db.query(User)
        .filter(User.role == "farmer")
        .order_by(User.green_points.desc())
        .limit(10)
        .all()
    )

    return {
        "green_points": current_user.green_points,
        "badges": all_badges,
        "challenges": challenges,
        "quizzes": [
            {
                "id": q["id"],
                "question": q["question"],
                "options": q["options"],
                "points": q["points"],
            }
            for q in EDUCATIONAL_QUIZZES
        ],
        "reward_history": [
            {
                "id": r.id,
                "points": r.points,
                "action_type": r.action_type,
                "description": r.description,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rewards
        ],
        "leaderboard": [
            {
                "rank": idx + 1,
                "name": u.full_name,
                "location": f"{u.district}, {u.state}",
                "points": u.green_points,
                "is_me": u.id == current_user.id,
            }
            for idx, u in enumerate(leaderboard_users)
        ],
    }


@router.post("/quiz")
def submit_quiz(
    payload: QuizSubmitRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    quiz = next((q for q in EDUCATIONAL_QUIZZES if q["id"] == payload.quiz_id), None)
    if not quiz:
        raise HTTPException(status_code=404, detail="Quiz not found.")

    is_correct = payload.selected_index == quiz["correct_index"]
    reward_info = None
    if is_correct:
        already = (
            db.query(Reward)
            .filter(
                Reward.user_id == current_user.id,
                Reward.action_type == "quiz_completed",
                Reward.description.contains(quiz["id"]),
            )
            .first()
        )
        if not already:
            reward_info = award_points(
                db,
                current_user,
                points=quiz["points"],
                action_type="quiz_completed",
                description=f"Completed quiz ({quiz['id']})",
            )

    return {
        "is_correct": is_correct,
        "correct_index": quiz["correct_index"],
        "explanation": quiz["explanation"],
        "reward": reward_info,
    }
