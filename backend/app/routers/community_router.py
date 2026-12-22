import uuid
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from ..config import UPLOAD_DIR
from ..database import get_db
from ..models import User, CommunityPost, Comment, Review
from ..schemas import CommentCreate, ReviewCreate
from ..auth import get_current_user, get_optional_user
from ..services.gamification_service import award_points

router = APIRouter(prefix="/api/community", tags=["Community & Reviews"])


@router.get("/posts")
def list_posts(
    category: Optional[str] = None,
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    q = db.query(CommunityPost).filter(CommunityPost.is_moderated == False)
    if category and category != "All":
        q = q.filter(CommunityPost.category == category)
    posts = q.order_by(CommunityPost.created_at.desc()).all()

    result = []
    for p in posts:
        author = db.query(User).filter(User.id == p.user_id).first()
        comments = (
            db.query(Comment)
            .filter(Comment.post_id == p.id)
            .order_by(Comment.created_at.asc())
            .all()
        )
        comment_list = []
        for c in comments:
            c_user = db.query(User).filter(User.id == c.user_id).first()
            comment_list.append({
                "id": c.id,
                "author_name": c_user.full_name if c_user else "Farmer",
                "author_role": c_user.role if c_user else "farmer",
                "content": c.content,
                "is_expert_reply": c.is_expert_reply,
                "created_at": c.created_at.isoformat() if c.created_at else None,
            })

        liked_by = p.liked_by_json or []
        result.append({
            "id": p.id,
            "author_name": author.full_name if author else "Farmer",
            "author_location": f"{author.district}, {author.state}" if author else "",
            "author_role": author.role if author else "farmer",
            "title": p.title,
            "content": p.content,
            "crop_name": p.crop_name,
            "category": p.category,
            "image_path": p.image_path,
            "likes_count": p.likes_count,
            "liked_by_me": (current_user.id in liked_by) if current_user else False,
            "is_expert_answered": p.is_expert_answered,
            "comments": comment_list,
            "created_at": p.created_at.isoformat() if p.created_at else None,
        })
    return {"posts": result}


@router.post("/posts")
async def create_post(
    title: str = Form(...),
    content: str = Form(...),
    crop_name: str = Form("General"),
    category: str = Form("Experience"),
    image: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    img_url = None
    if image is not None and image.filename:
        ext = Path(image.filename).suffix.lower()
        if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
            raise HTTPException(status_code=400, detail="Unsupported image format.")
        fname = f"post_{current_user.id}_{uuid.uuid4().hex[:8]}{ext}"
        dest = UPLOAD_DIR / "community" / fname
        dest.write_bytes(await image.read())
        img_url = f"/uploads/community/{fname}"

    post = CommunityPost(
        user_id=current_user.id,
        title=title.strip(),
        content=content.strip(),
        crop_name=crop_name.strip(),
        category=category.strip(),
        image_path=img_url,
        liked_by_json=[],
    )
    db.add(post)
    db.commit()
    db.refresh(post)

    award_points(
        db,
        current_user,
        points=15,
        action_type="community_post",
        description=f"Shared community post: {title[:40]}",
    )
    return {"message": "Post published.", "post_id": post.id}


@router.post("/posts/{post_id}/like")
def toggle_like_post(
    post_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found.")
    liked = list(post.liked_by_json or [])
    if current_user.id in liked:
        liked.remove(current_user.id)
    else:
        liked.append(current_user.id)
    post.liked_by_json = liked
    post.likes_count = len(liked)
    db.commit()
    return {"likes_count": post.likes_count, "liked_by_me": current_user.id in liked}


@router.post("/posts/{post_id}/comments")
def add_comment(
    post_id: int,
    payload: CommentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    post = db.query(CommunityPost).filter(CommunityPost.id == post_id).first()
    if not post:
        raise HTTPException(status_code=404, detail="Post not found.")
    is_expert = current_user.role == "expert"
    comment = Comment(
        post_id=post.id,
        user_id=current_user.id,
        content=payload.content.strip(),
        is_expert_reply=is_expert,
    )
    if is_expert:
        post.is_expert_answered = True
    db.add(comment)
    db.commit()
    return {"message": "Comment added."}


@router.get("/reviews")
def list_reviews(db: Session = Depends(get_db)):
    reviews = (
        db.query(Review)
        .filter(Review.is_approved == True)
        .order_by(Review.created_at.desc())
        .all()
    )
    out = []
    for r in reviews:
        u = db.query(User).filter(User.id == r.user_id).first()
        out.append({
            "id": r.id,
            "author_name": u.full_name if u else "Farmer",
            "author_location": f"{u.district}, {u.state}" if u else "",
            "target_type": r.target_type,
            "rating": r.rating,
            "comment": r.comment,
            "ai_prediction_correct": r.ai_prediction_correct,
            "followed_recommendation": r.followed_recommendation,
            "actual_outcome": r.actual_outcome,
            "expert_verified": r.expert_verified,
            "scan_id": r.scan_id,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        })
    return {"reviews": out}


@router.post("/reviews")
def create_review(
    payload: ReviewCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    review = Review(
        user_id=current_user.id,
        target_type=payload.target_type,
        rating=payload.rating,
        comment=payload.comment.strip(),
        ai_prediction_correct=payload.ai_prediction_correct,
        followed_recommendation=payload.followed_recommendation,
        actual_outcome=payload.actual_outcome,
        scan_id=payload.scan_id,
        expert_verified=False,
        is_approved=True,
    )
    db.add(review)
    db.commit()
    reward_info = award_points(
        db,
        current_user,
        points=20,
        action_type="review_submitted",
        description=f"Submitted {payload.target_type} review & outcome feedback",
    )
    return {"message": "Review and outcome feedback recorded.", "id": review.id, "reward": reward_info}
