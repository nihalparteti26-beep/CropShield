import uuid
import shutil
from pathlib import Path
from typing import Optional
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Query
from fastapi.responses import FileResponse
from datetime import timedelta
import jwt
from ..config import JWT_SECRET_KEY, JWT_ALGORITHM
from sqlalchemy.orm import Session
from ..config import UPLOAD_DIR, MAX_UPLOAD_BYTES
from ..database import get_db
from ..models import User, Farm, Crop, CropScan, CropDiagnosisResult, ExpertVerification, Notification
from ..schemas import ScanFeedbackRequest
from ..auth import get_current_user, create_access_token
from ..services.cropsense_service import analyze_crop_image
from ..services.gamification_service import award_points

router = APIRouter(prefix="/api/cropsense", tags=["CropSense AI"])

ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}

DEMO_SAMPLE_IMAGES = [
    {
        "id": "soybean_heat",
        "label": "Soybean Leaf (Heat & Moisture Stress Sample)",
        "crop_name": "Soybean",
        "plant_part": "Leaf",
        "growth_stage": "Pod Filling",
        "visible_symptoms": "Leaves curling during midday heat with dry scorched tips",
        "weather_conditions": "Hot & Dry (36°C)",
        "recent_rainfall_mm": 0,
        "filename": "sample_soybean_heat_stress.jpg",
        "image_url": "/api/cropsense/sample-image/sample_soybean_heat_stress.jpg",
    },
    {
        "id": "wheat_fungal",
        "label": "Wheat Leaf (Fungal Spot Sample)",
        "crop_name": "Wheat",
        "plant_part": "Leaf",
        "growth_stage": "Grain Filling",
        "visible_symptoms": "Brown spots with yellow halos on lower leaves after rain",
        "weather_conditions": "Humid & Cloudy (27°C)",
        "recent_rainfall_mm": 32,
        "filename": "sample_wheat_fungal_spot.jpg",
        "image_url": "/api/cropsense/sample-image/sample_wheat_fungal_spot.jpg",
    },
    {
        "id": "maize_nutrient",
        "label": "Maize Leaf (Chlorosis / Nutrient Deficiency Sample)",
        "crop_name": "Maize",
        "plant_part": "Leaf",
        "growth_stage": "Vegetative",
        "visible_symptoms": "Uniform pale yellowing along older lower leaves",
        "weather_conditions": "Warm (30°C)",
        "recent_rainfall_mm": 12,
        "filename": "sample_maize_nutrient_yellow.jpg",
        "image_url": "/api/cropsense/sample-image/sample_maize_nutrient_yellow.jpg",
    },
    {
        "id": "rice_healthy",
        "label": "Rice Leaf (Healthy Foliage Sample)",
        "crop_name": "Rice",
        "plant_part": "Leaf",
        "growth_stage": "Flowering",
        "visible_symptoms": "No visible spots or wilting, deep green healthy blade",
        "weather_conditions": "Normal (29°C)",
        "recent_rainfall_mm": 18,
        "filename": "sample_rice_healthy.jpg",
        "image_url": "/api/cropsense/sample-image/sample_rice_healthy.jpg",
    },
]


def _serialize_scan(scan: CropScan, viewer: Optional[User] = None) -> dict:
    diag = scan.diagnosis
    ev = scan.expert_verification
    image_path = scan.image_path
    if viewer and image_path:
        filename = Path(image_path).name
        image_token = create_access_token(
            {"sub": str(viewer.id), "role": viewer.role, "scope": "crop_image"},
            expires_delta=timedelta(minutes=15),
        )
        image_path = f"/api/cropsense/image/{filename}?token={image_token}"
    return {
        "id": scan.id,
        "user_id": scan.user_id,
        "crop_name": scan.crop_name,
        "plant_part": scan.plant_part,
        "growth_stage": scan.growth_stage,
        "soil_type": scan.soil_type,
        "recent_rainfall_mm": scan.recent_rainfall_mm,
        "recent_irrigation": scan.recent_irrigation,
        "farm_location": scan.farm_location,
        "weather_conditions": scan.weather_conditions,
        "visible_symptoms": scan.visible_symptoms,
        "image_path": image_path,
        "is_demo": scan.is_demo,
        "farmer_feedback": scan.farmer_feedback,
        "created_at": scan.created_at.isoformat() if scan.created_at else None,
        "diagnosis": {
            "model_mode": diag.model_mode,
            "model_version": diag.model_version,
            "is_demo_model": diag.model_mode == "demo_cv_inference",
            "top_causes": diag.top_causes_json,
            "primary_cause": diag.primary_cause,
            "primary_category": diag.primary_category,
            "primary_confidence": diag.primary_confidence,
            "is_uncertain": diag.is_uncertain,
            "uncertainty_reasons": diag.uncertainty_reasons_json,
            "follow_up_questions": diag.follow_up_questions_json,
            "symptoms": diag.symptoms_json,
            "preventive_measures": diag.preventive_measures_json,
            "safe_guidance": diag.safe_guidance_json,
            "next_steps": diag.next_steps_json,
            "expert_verification_recommended": diag.expert_verification_recommended,
            "agribalance_signal": diag.agribalance_signal_json,
        }
        if diag
        else None,
        "expert_verification": {
            "status": ev.status,
            "verified_diagnosis": ev.verified_diagnosis,
            "expert_comments": ev.expert_comments,
            "recommended_actions": ev.recommended_actions,
            "resource_adjustment_advice": ev.resource_adjustment_advice,
            "updated_at": ev.updated_at.isoformat() if ev.updated_at else None,
        }
        if ev
        else None,
    }


@router.get("/samples")
def get_demo_samples():
    return {"samples": DEMO_SAMPLE_IMAGES}


@router.get("/sample-image/{filename}")
def get_sample_image(filename: str):
    allowed = {item["filename"] for item in DEMO_SAMPLE_IMAGES}
    if filename not in allowed:
        raise HTTPException(status_code=404, detail="Sample image not found.")
    path = UPLOAD_DIR / "scans" / filename
    if not path.is_file():
        # The original demo samples ship with the application source. Keep
        # them accessible even when custom uploads live on a persistent disk.
        path = Path(__file__).resolve().parents[2] / "uploads" / "scans" / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Sample image not found.")
    return FileResponse(path)


@router.get("/image/{filename}")
def get_private_scan_image(
    filename: str,
    token: str = Query(...),
    db: Session = Depends(get_db),
):
    if Path(filename).name != filename or filename in {".", ".."}:
        raise HTTPException(status_code=404, detail="Image not found.")
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        if payload.get("scope") != "crop_image":
            raise ValueError("Invalid token scope")
        viewer_id = int(payload.get("sub"))
    except Exception:
        raise HTTPException(status_code=401, detail="Image link is invalid or expired.")
    viewer = db.query(User).filter(User.id == viewer_id, User.is_active == True).first()
    if not viewer:
        raise HTTPException(status_code=401, detail="Image link is invalid or expired.")
    scan_query = db.query(CropScan).filter(CropScan.image_path.endswith("/" + filename))
    if viewer.role not in ("expert", "admin"):
        scan_query = scan_query.filter(CropScan.user_id == viewer_id)
    scan = scan_query.first()
    if not scan:
        raise HTTPException(status_code=404, detail="Image not found.")
    path = UPLOAD_DIR / "scans" / filename
    if not path.is_file():
        # Older bundled demo scans may still be stored with the source tree.
        path = Path(__file__).resolve().parents[2] / "uploads" / "scans" / filename
    if not path.is_file():
        raise HTTPException(status_code=404, detail="Image not found.")
    return FileResponse(path)


@router.post("/analyze")
async def analyze_crop(
    crop_name: str = Form(...),
    plant_part: str = Form("Leaf"),
    growth_stage: str = Form("Vegetative"),
    soil_type: str = Form("Black Cotton Soil (Vertisol)"),
    recent_rainfall_mm: float = Form(0.0),
    recent_irrigation: str = Form("Moderate (3-5 days ago)"),
    farm_location: str = Form("Indore, Madhya Pradesh"),
    weather_conditions: str = Form("Warm (32°C)"),
    visible_symptoms: str = Form(""),
    sample_filename: Optional[str] = Form(None),
    image: Optional[UploadFile] = File(None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    disk_path: Optional[Path] = None
    web_path: str = ""
    is_demo = False

    if image is not None and image.filename:
        ext = Path(image.filename).suffix.lower()
        if ext not in ALLOWED_EXTENSIONS:
            raise HTTPException(status_code=400, detail="Unsupported image format. Please upload JPG, JPEG, PNG, or WEBP.")
        unique_name = f"scan_{current_user.id}_{uuid.uuid4().hex[:10]}{ext}"
        disk_path = UPLOAD_DIR / "scans" / unique_name
        content = await image.read(MAX_UPLOAD_BYTES + 1)
        if not content:
            raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
        if len(content) > MAX_UPLOAD_BYTES:
            raise HTTPException(status_code=413, detail=f"Image exceeds the {MAX_UPLOAD_BYTES // (1024 * 1024)} MB upload limit.")
        from PIL import Image, UnidentifiedImageError
        import io
        try:
            with Image.open(io.BytesIO(content)) as uploaded_image:
                expected_formats = {".jpg": "JPEG", ".jpeg": "JPEG", ".png": "PNG", ".webp": "WEBP"}
                if uploaded_image.format != expected_formats.get(ext):
                    raise HTTPException(status_code=400, detail="The file extension does not match the image format.")
                if uploaded_image.width * uploaded_image.height > 20_000_000:
                    raise HTTPException(status_code=413, detail="Image dimensions are too large. Please upload an image under 20 megapixels.")
                uploaded_image.verify()
        except HTTPException:
            raise
        except (UnidentifiedImageError, Image.DecompressionBombError, OSError, ValueError):
            raise HTTPException(status_code=400, detail="The uploaded file is not a valid supported image.")
        disk_path.write_bytes(content)
        web_path = f"/uploads/scans/{unique_name}"
    elif sample_filename:
        safe_name = Path(sample_filename).name
        candidate = UPLOAD_DIR / "scans" / safe_name
        if not candidate.exists():
            bundled_sample = Path(__file__).resolve().parents[2] / "uploads" / "scans" / safe_name
            if not bundled_sample.is_file():
                raise HTTPException(status_code=404, detail="Demo sample image not found.")
            candidate.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(bundled_sample, candidate)
        disk_path = candidate
        web_path = f"/uploads/scans/{safe_name}"
        is_demo = True
    else:
        raise HTTPException(status_code=400, detail="Please upload a crop image or choose a demo sample image.")

    try:
        result = analyze_crop_image(
            image_path=str(disk_path),
            crop_name=crop_name,
            plant_part=plant_part,
            growth_stage=growth_stage,
            soil_type=soil_type,
            recent_rainfall_mm=recent_rainfall_mm,
            recent_irrigation=recent_irrigation,
            weather_conditions=weather_conditions,
            visible_symptoms=visible_symptoms,
        )
    except HTTPException:
        raise
    except Exception:
        if disk_path and not is_demo:
            disk_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Could not process this image. Please upload a clear JPG, PNG, or WEBP crop photo.")

    farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
    matched_crop = (
        db.query(Crop)
        .filter(Crop.user_id == current_user.id, Crop.crop_name.ilike(crop_name.strip()))
        .first()
    )

    scan = CropScan(
        user_id=current_user.id,
        farm_id=farm.id if farm else None,
        crop_id=matched_crop.id if matched_crop else None,
        crop_name=crop_name.strip(),
        plant_part=plant_part,
        growth_stage=growth_stage,
        soil_type=soil_type,
        recent_rainfall_mm=recent_rainfall_mm,
        recent_irrigation=recent_irrigation,
        farm_location=farm_location,
        weather_conditions=weather_conditions,
        visible_symptoms=visible_symptoms,
        image_path=web_path,
        is_demo=is_demo,
    )
    db.add(scan)
    db.flush()

    diag = CropDiagnosisResult(
        scan_id=scan.id,
        model_mode=result["model_mode"],
        model_version=result["model_version"],
        top_causes_json=result["top_causes"],
        primary_cause=result["primary_cause"],
        primary_category=result["primary_category"],
        primary_confidence=result["primary_confidence"],
        is_uncertain=result["is_uncertain"],
        uncertainty_reasons_json=result["uncertainty_reasons"],
        follow_up_questions_json=result["follow_up_questions"],
        symptoms_json=result["symptoms"],
        preventive_measures_json=result["preventive_measures"],
        safe_guidance_json=result["safe_guidance"],
        next_steps_json=result["next_steps"],
        expert_verification_recommended=result["expert_verification_recommended"],
        agribalance_signal_json=result["agribalance_signal"],
    )
    db.add(diag)

    if matched_crop:
        matched_crop.health_status = (
            f"Uncertain ({result['primary_cause']})" if result["is_uncertain"] else result["primary_cause"]
        )

    if result["expert_verification_recommended"]:
        db.add(ExpertVerification(scan_id=scan.id, status="pending"))
        db.add(
            Notification(
                user_id=current_user.id,
                title=f"CropSense Scan Queued for Expert Review ({crop_name})",
                message=(
                    f"CropSense detected {result['primary_cause']} ({result['primary_confidence']}%). "
                    + ("Uncertainty warning raised — " if result["is_uncertain"] else "")
                    + "An agricultural expert can verify this diagnosis."
                ),
                category="expert",
                action_link="/history",
            )
        )

    db.commit()
    db.refresh(scan)

    reward_info = award_points(
        db,
        current_user,
        points=20,
        action_type="cropsense_scan",
        description=f"Scanned {crop_name} ({plant_part}) with CropSense AI",
    )

    return {
        "scan": _serialize_scan(scan, current_user),
        "cv_metrics": result["cv_metrics"],
        "reward": reward_info,
    }


@router.get("/history")
def get_scan_history(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scans = (
        db.query(CropScan)
        .filter(CropScan.user_id == current_user.id)
        .order_by(CropScan.created_at.desc())
        .all()
    )
    return {"scans": [_serialize_scan(s, current_user) for s in scans]}


@router.get("/history/{scan_id}")
def get_scan_detail(
    scan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = db.query(CropScan).filter(CropScan.id == scan_id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found.")
    if scan.user_id != current_user.id and current_user.role not in ("expert", "admin"):
        raise HTTPException(status_code=403, detail="Access denied.")
    return {"scan": _serialize_scan(scan, current_user)}


@router.post("/history/{scan_id}/feedback")
def submit_scan_feedback(
    scan_id: int,
    payload: ScanFeedbackRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scan = db.query(CropScan).filter(CropScan.id == scan_id, CropScan.user_id == current_user.id).first()
    if not scan:
        raise HTTPException(status_code=404, detail="Scan not found.")
    scan.farmer_feedback = payload.farmer_feedback.strip()
    db.commit()
    return {"message": "Feedback saved to crop health record."}
