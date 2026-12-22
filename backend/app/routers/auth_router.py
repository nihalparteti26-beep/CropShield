import secrets
import hashlib
import time
import smtplib
from email.message import EmailMessage
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy import or_
from ..database import get_db
from ..models import User, Farm, SoilInformation, Notification
from ..schemas import (
    RegisterRequest,
    LoginRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    ProfileUpdateRequest,
)
from ..auth import hash_password, verify_password, create_access_token, get_current_user
from ..config import (
    APP_ENV, DEMO_MODE_ENABLED, RESET_TOKEN_EXPOSED_DEMO, RESET_TOKEN_TTL_MINUTES,
    SMTP_HOST, SMTP_PORT, SMTP_USERNAME, SMTP_PASSWORD, SMTP_FROM, SMTP_USE_TLS,
)

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _serialize_user(user: User) -> dict:
    return {
        "id": user.id,
        "full_name": user.full_name,
        "mobile_number": user.mobile_number,
        "email": user.email,
        "role": user.role,
        "state": user.state,
        "district": user.district,
        "village": user.village,
        "preferred_language": user.preferred_language,
        "total_land_area": user.total_land_area,
        "soil_type": user.soil_type,
        "green_points": user.green_points,
        "specialization": user.specialization,
        "is_active": user.is_active,
        "created_at": user.created_at.isoformat() if user.created_at else None,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: Session = Depends(get_db)):
    if payload.password != payload.confirm_password:
        raise HTTPException(status_code=400, detail="Passwords do not match.")

    # Public self-registration must never grant staff privileges.
    role = "farmer"
    existing = db.query(User).filter(User.mobile_number == payload.mobile_number.strip()).first()
    if existing:
        raise HTTPException(status_code=400, detail="Mobile number is already registered.")
    if payload.email:
        existing_email = db.query(User).filter(User.email == payload.email.strip().lower()).first()
        if existing_email:
            raise HTTPException(status_code=400, detail="Email is already registered.")

    user = User(
        full_name=payload.full_name.strip(),
        mobile_number=payload.mobile_number.strip(),
        email=payload.email.strip().lower() if payload.email else None,
        role=role,
        state=payload.state.strip(),
        district=payload.district.strip(),
        village=payload.village.strip(),
        preferred_language=payload.preferred_language,
        total_land_area=payload.total_land_area,
        soil_type=payload.soil_type,
        password_hash=hash_password(payload.password),
        green_points=25,
    )
    db.add(user)
    db.flush()

    if role == "farmer":
        farm = Farm(
            user_id=user.id,
            name=f"{user.full_name.split()[0]}'s Farm",
            state=user.state,
            district=user.district,
            village=user.village,
            total_area_acres=user.total_land_area,
            soil_type=user.soil_type,
            available_water_liters=round(user.total_land_area * 42000.0, 0),
            remaining_budget_inr=round(user.total_land_area * 5500.0, 0),
        )
        db.add(farm)
        db.flush()
        db.add(
            SoilInformation(
                farm_id=farm.id,
                user_id=user.id,
                soil_type=user.soil_type,
            )
        )

    db.add(
        Notification(
            user_id=user.id,
            title="Welcome to CropShield!",
            message="Your account is active. Start by adding your crops or scanning a leaf with CropSense AI.",
            category="system",
            action_link="/cropsense",
        )
    )
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/login")
def login(payload: LoginRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(or_(User.mobile_number == ident, User.email == ident.lower()))
        .first()
    )
    if not user:
        verify_password(payload.password, hash_password("not-a-real-account-password"))
        raise HTTPException(status_code=401, detail="Invalid mobile/email or password.")
    if not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid mobile/email or password.")
    if not user.is_active:
        raise HTTPException(status_code=403, detail="Account is deactivated. Contact administrator.")

    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {"access_token": token, "token_type": "bearer", "user": _serialize_user(user)}


@router.post("/demo-session")
def demo_session(role: str = "farmer", db: Session = Depends(get_db)):
    """Development/hackathon demo helper. Disabled in production by default."""
    if not DEMO_MODE_ENABLED or APP_ENV == "production":
        raise HTTPException(status_code=404, detail="Demo access is disabled.")
    mobile_map = {
        "farmer": "9826100001",
        "expert": "9826200001",
        "admin": "9826300001",
    }
    mobile = mobile_map.get(role)
    if not mobile:
        raise HTTPException(status_code=400, detail="Invalid demo role.")
    user = db.query(User).filter(User.mobile_number == mobile, User.is_active == True).first()
    if not user:
        raise HTTPException(status_code=404, detail="Demo account not seeded.")
    token = create_access_token({"sub": str(user.id), "role": user.role})
    return {
        "access_token": token,
        "token_type": "bearer",
        "user": _serialize_user(user),
        "is_demo_session": True,
    }


@router.post("/forgot-password")
def forgot_password(payload: ForgotPasswordRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(or_(User.mobile_number == ident, User.email == ident.lower()))
        .first()
    )
    generic = {"message": "If an account matches that identifier, recovery instructions will be sent when email/SMS delivery is configured. Otherwise, contact the site administrator."}
    smtp_ready = bool(SMTP_HOST and SMTP_FROM and user and user.email)
    if not user or not (RESET_TOKEN_EXPOSED_DEMO or smtp_ready):
        return generic

    token = secrets.token_urlsafe(32)
    expires_at = int(time.time()) + RESET_TOKEN_TTL_MINUTES * 60
    token_hash = hashlib.sha256(token.encode("utf-8")).hexdigest()
    user.reset_token = f"{token_hash}:{expires_at}"
    db.commit()
    if RESET_TOKEN_EXPOSED_DEMO:
        return {**generic, "demo_reset_token": token}
    try:
        message = EmailMessage()
        message["Subject"] = "CropShield password reset"
        message["From"] = SMTP_FROM
        message["To"] = user.email
        message.set_content(
            f"Your CropShield password reset token is: {token}\\n"
            f"It expires in {RESET_TOKEN_TTL_MINUTES} minutes. "
            "If you did not request this, you can ignore this email."
        )
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT, timeout=10) as smtp:
            if SMTP_USE_TLS:
                smtp.starttls()
            if SMTP_USERNAME:
                smtp.login(SMTP_USERNAME, SMTP_PASSWORD)
            smtp.send_message(message)
    except Exception:
        user.reset_token = None
        db.commit()
    return generic


@router.post("/reset-password")
def reset_password(payload: ResetPasswordRequest, db: Session = Depends(get_db)):
    ident = payload.identifier.strip()
    user = (
        db.query(User)
        .filter(or_(User.mobile_number == ident, User.email == ident.lower()))
        .first()
    )
    stored = (user.reset_token or "").split(":", 1) if user else []
    if len(stored) != 2:
        raise HTTPException(status_code=400, detail="Invalid or expired recovery token.")
    expected_hash, expires_text = stored
    supplied_hash = hashlib.sha256(payload.reset_token.strip().encode("utf-8")).hexdigest()
    try:
        not_expired = int(expires_text) >= int(time.time())
    except ValueError:
        not_expired = False
    if not secrets.compare_digest(expected_hash, supplied_hash) or not not_expired:
        if user:
            user.reset_token = None
            db.commit()
        raise HTTPException(status_code=400, detail="Invalid or expired recovery token.")
    user.password_hash = hash_password(payload.new_password)
    user.reset_token = None
    db.commit()
    return {"message": "Password updated successfully. You may now sign in."}


@router.get("/me")
def get_me(current_user: User = Depends(get_current_user)):
    return {"user": _serialize_user(current_user)}


@router.put("/profile")
def update_profile(
    payload: ProfileUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    for field in ("full_name", "email", "state", "district", "village", "preferred_language", "total_land_area", "soil_type"):
        val = getattr(payload, field)
        if val is not None:
            setattr(current_user, field, val)
    db.commit()
    db.refresh(current_user)
    return {"user": _serialize_user(current_user)}
