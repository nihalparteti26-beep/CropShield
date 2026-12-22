import os
import math
from typing import Dict, Any, List, Optional
import numpy as np
from PIL import Image, ImageStat
from ..config import CROPSENSE_MODEL_PATH, CROPSENSE_MODEL_FRAMEWORK


# Curated agricultural knowledge base for causes (PlantVillage-aligned categories)
CAUSE_LIBRARY: Dict[str, Dict[str, Any]] = {
    "Fungal Leaf Blight / Spot": {
        "category": "Plant Disease",
        "symptoms": [
            "Brown or dark necrotic spots with yellow halos on older or lower leaves",
            "Irregular lesions spreading along leaf margins during humid conditions",
            "Premature leaf drying or spotting on foliage",
        ],
        "reasons": [
            "High relative humidity or recent rainfall keeping leaf surfaces wet",
            "Dense canopy airflow restriction or overhead irrigation splash",
        ],
        "preventive_measures": [
            "Avoid overhead sprinkler irrigation; water at the root zone in early morning",
            "Improve field drainage and remove heavily infected lower plant debris",
            "Ensure adequate plant spacing for airflow and avoid excess nitrogen",
        ],
        "safe_guidance": [
            "Monitor nearby plants over the next 48-72 hours for lesion spread",
            "Consult a local Krishi Vigyan Kendra (KVK) or Agricultural Expert before any chemical application",
        ],
        "next_steps": [
            "Reduce excess irrigation on affected plot to avoid fungal spread",
            "Upload a closer, sharp photo of the lesion underside if symptoms worsen",
            "Review AgriBalance allocation to prioritize drainage and preventive care budget",
        ],
        "water_action": "reduce_or_hold",
        "budget_focus": "preventive_field_care",
    },
    "Nitrogen / Nutrient Deficiency (Chlorosis)": {
        "category": "Nutrient Deficiency",
        "symptoms": [
            "Uniform pale green or yellowing starting from older lower leaves",
            "Stunted vegetative growth or thinner stems compared to healthy plants",
            "Reduced leaf chlorophyll density across blade area",
        ],
        "reasons": [
            "Insufficient soil nitrogen or nutrient leaching after heavy rainfall/irrigation",
            "Suboptimal soil pH or low organic matter limiting nutrient uptake",
        ],
        "preventive_measures": [
            "Conduct a Soil Health Card test before adding fertilizers",
            "Incorporate well-decomposed compost or organic manure to improve soil retention",
            "Split nutrient application rather than applying everything at once",
        ],
        "safe_guidance": [
            "Do not over-irrigate, as excess water washes soluble nutrients below the root zone",
            "Verify soil pH and NPK levels with an agricultural expert for crop-specific nutrition",
        ],
        "next_steps": [
            "Update your farm Soil Information record with recent soil test values",
            "Reallocate a portion of AgriBalance budget toward soil testing and organic enrichment",
            "Request expert review if yellowing spreads rapidly to new upper leaves",
        ],
        "water_action": "moderate_avoid_leaching",
        "budget_focus": "soil_nutrition",
    },
    "Heat & Moisture Stress": {
        "category": "Weather Stress",
        "symptoms": [
            "Leaf curling, wilting during midday heat, or scorched leaf tips",
            "Dull grayish-green foliage tone and loss of leaf turgor",
            "Dry soil surface coupled with high daytime temperatures",
        ],
        "reasons": [
            "Elevated daytime temperature and low atmospheric humidity",
            "Soil moisture deficit during an active crop growth stage",
        ],
        "preventive_measures": [
            "Apply organic crop residue mulching to reduce soil evaporation by 25-35%",
            "Schedule irrigation during early morning or late evening to minimize evaporation loss",
            "Use drip or furrow irrigation instead of flood irrigation where possible",
        ],
        "safe_guidance": [
            "Avoid midday watering on hot leaves; focus moisture at the root zone",
            "Balance irrigation across all farm crops so high-priority stages are not starved",
        ],
        "next_steps": [
            "Send this Heat Stress signal directly to AgriBalance to re-evaluate water distribution",
            "Check the 5-day weather forecast for upcoming rainfall or heatwave alerts",
        ],
        "water_action": "prioritize_targeted_irrigation",
        "budget_focus": "mulching_and_irrigation",
    },
    "Healthy Crop Foliage": {
        "category": "Healthy Crop",
        "symptoms": [
            "Vibrant, uniform chlorophyll green leaf coloration",
            "Firm leaf structure without significant necrosis, curling, or spotting",
        ],
        "reasons": [
            "Balanced soil moisture, adequate nutrition, and favorable microclimate",
        ],
        "preventive_measures": [
            "Maintain regular weekly visual scouting of leaves and stems",
            "Continue scheduled soil-moisture-based irrigation rather than fixed flooding",
        ],
        "safe_guidance": [
            "Keep recording scans periodically to track crop health across growth stages",
        ],
        "next_steps": [
            "Continue current resource plan in AgriBalance and conserve surplus water",
        ],
        "water_action": "maintain_optimal",
        "budget_focus": "standard_maintenance",
    },
}


def _extract_image_features(image_path: str) -> Dict[str, float]:
    """Extracts deterministic computer-vision color, texture, and quality metrics from an uploaded crop image."""
    with Image.open(image_path) as img:
        rgb = img.convert("RGB")
        resized = rgb.resize((224, 224))
        arr = np.asarray(resized, dtype=np.float32) / 255.0

        r = arr[:, :, 0]
        g = arr[:, :, 1]
        b = arr[:, :, 2]

        # Excess Green Index (ExG = 2G - R - B) — standard agronomic vegetation index
        exg = 2.0 * g - r - b
        green_mask = (g > r * 1.03) & (g > b * 1.05) & (g > 0.18)
        yellow_mask = (r > 0.45) & (g > 0.42) & (b < 0.35) & (np.abs(r - g) < 0.18)
        brown_dark_mask = (r > g * 0.98) & (r > b * 1.15) & (g < 0.48) & (r < 0.65)
        pale_dry_mask = (r > 0.55) & (g > 0.50) & (b > 0.40)

        brightness = float(np.mean((r + g + b) / 3.0))
        stat = ImageStat.Stat(resized.convert("L"))
        contrast = float(stat.stddev[0]) / 255.0

        # Edge/lesion texture proxy using simple gradient magnitude
        gx = np.abs(np.diff(arr.mean(axis=2), axis=1))
        gy = np.abs(np.diff(arr.mean(axis=2), axis=0))
        texture_energy = float((np.mean(gx) + np.mean(gy)) / 2.0)

        return {
            "green_ratio": float(np.mean(green_mask)),
            "yellow_ratio": float(np.mean(yellow_mask)),
            "brown_ratio": float(np.mean(brown_dark_mask)),
            "pale_dry_ratio": float(np.mean(pale_dry_mask)),
            "exg_mean": float(np.mean(exg)),
            "brightness": brightness,
            "contrast": contrast,
            "texture_energy": texture_energy,
        }


def _external_model_available() -> bool:
    return bool(CROPSENSE_MODEL_PATH and os.path.exists(CROPSENSE_MODEL_PATH))


def _run_external_model_hook(image_path: str, metadata: Dict[str, Any]) -> Optional[Dict[str, float]]:
    """
    Integration hook for a real trained PlantVillage/field PyTorch, ONNX, or TensorFlow model.
    Returns class scores dict if configured and loadable; otherwise returns None so the system
    explicitly falls back to labelled Demo CV Inference Mode.
    """
    if not _external_model_available():
        return None
    # Developers can plug torch/onnxruntime/tensorflow inference here when CROPSENSE_MODEL_PATH is supplied.
    return None


def analyze_crop_image(
    image_path: str,
    crop_name: str,
    plant_part: str = "Leaf",
    growth_stage: str = "Vegetative",
    soil_type: str = "Black Cotton Soil (Vertisol)",
    recent_rainfall_mm: float = 0.0,
    recent_irrigation: str = "Moderate",
    weather_conditions: str = "Warm",
    visible_symptoms: str = "",
) -> Dict[str, Any]:
    """
    Runs crop health evaluation and returns ranked top-3 causes, uncertainty flags,
    actionable non-chemical guidance, and a structured AgriBalance intelligence signal.
    """
    metadata = {
        "crop_name": crop_name,
        "plant_part": plant_part,
        "growth_stage": growth_stage,
        "soil_type": soil_type,
        "recent_rainfall_mm": recent_rainfall_mm,
        "recent_irrigation": recent_irrigation,
        "weather_conditions": weather_conditions,
        "visible_symptoms": visible_symptoms,
    }

    external_scores = _run_external_model_hook(image_path, metadata)
    features = _extract_image_features(image_path)

    if external_scores is not None:
        model_mode = f"trained_model_{CROPSENSE_MODEL_FRAMEWORK}"
        model_version = os.path.basename(CROPSENSE_MODEL_PATH)
        raw_scores = external_scores
    else:
        model_mode = "demo_cv_inference"
        model_version = "CropSense-DemoCV-FeatureFusion-v1.0"

        # Deterministic CV + agronomy context scoring (never random)
        fungal_score = 0.16 + features["brown_ratio"] * 1.65 + features["texture_energy"] * 1.35
        nutrient_score = 0.16 + features["yellow_ratio"] * 1.60 + max(0.0, 0.25 - features["exg_mean"]) * 0.75
        weather_score = 0.16 + features["pale_dry_ratio"] * 0.90 + max(0.0, 0.25 - features["green_ratio"]) * 0.65
        healthy_score = 0.16 + features["green_ratio"] * 1.25 + max(0.0, features["exg_mean"]) * 1.05 - features["brown_ratio"] * 0.95

        # Context-aware agronomic priors (rainfall, weather, symptoms)
        symptoms_lower = (visible_symptoms or "").lower()
        weather_lower = (weather_conditions or "").lower()
        irrig_lower = (recent_irrigation or "").lower()

        if recent_rainfall_mm >= 25 or "humid" in weather_lower or "rain" in weather_lower:
            fungal_score += 0.28
        if "spot" in symptoms_lower or "blight" in symptoms_lower or "fung" in symptoms_lower or "lesion" in symptoms_lower or "rot" in symptoms_lower:
            fungal_score += 0.42
            healthy_score -= 0.22

        if "yellow" in symptoms_lower or "pale" in symptoms_lower or "chlorosis" in symptoms_lower or "stunt" in symptoms_lower:
            nutrient_score += 0.42
            healthy_score -= 0.20
        if "sandy" in (soil_type or "").lower():
            nutrient_score += 0.10

        if "heat" in weather_lower or "dry" in weather_lower or "drought" in weather_lower or "hot" in weather_lower:
            weather_score += 0.42
            healthy_score -= 0.18
        if "wilt" in symptoms_lower or "curl" in symptoms_lower or "scorch" in symptoms_lower or "dry" in symptoms_lower:
            weather_score += 0.44
            healthy_score -= 0.24
        if recent_rainfall_mm <= 2 and ("none" in irrig_lower or "10+" in irrig_lower or "week" in irrig_lower or "8 day" in irrig_lower):
            weather_score += 0.22

        if "healthy" in symptoms_lower or "normal" in symptoms_lower or "no visible" in symptoms_lower:
            healthy_score += 0.38

        raw_scores = {
            "Fungal Leaf Blight / Spot": max(0.05, fungal_score),
            "Nitrogen / Nutrient Deficiency (Chlorosis)": max(0.05, nutrient_score),
            "Heat & Moisture Stress": max(0.05, weather_score),
            "Healthy Crop Foliage": max(0.05, healthy_score),
        }

    # Softmax-like temperature normalization for calibrated probability distribution
    temperature = 0.38
    max_s = max(raw_scores.values())
    exp_scores = {k: math.exp((v - max_s) / temperature) for k, v in raw_scores.items()}
    total_exp = sum(exp_scores.values())
    probs = {k: round((v / total_exp) * 100.0, 1) for k, v in exp_scores.items()}

    ranked = sorted(probs.items(), key=lambda x: x[1], reverse=True)
    top3 = ranked[:3]
    # Normalize top3 display percentages or keep exact model probabilities
    top_causes = [
        {
            "cause": name,
            "category": CAUSE_LIBRARY[name]["category"],
            "confidence": conf,
        }
        for name, conf in top3
    ]

    primary_cause = top_causes[0]["cause"]
    primary_category = top_causes[0]["category"]
    primary_confidence = top_causes[0]["confidence"]
    second_confidence = top_causes[1]["confidence"]
    margin = primary_confidence - second_confidence

    # Uncertainty Detection Logic
    uncertainty_reasons: List[str] = []
    follow_up_questions: List[str] = []

    if features["brightness"] < 0.14 or features["brightness"] > 0.90:
        uncertainty_reasons.append("Image lighting is too dark or overexposed for reliable leaf inspection.")
        follow_up_questions.append("Please upload a clearer photo taken in natural daylight without harsh glare.")
    if features["contrast"] < 0.08:
        uncertainty_reasons.append("Image contrast/sharpness appears low or blurry.")
        follow_up_questions.append("Capture a sharper close-up focused directly on the affected leaf or stem.")
    if features["green_ratio"] < 0.04 and features["yellow_ratio"] < 0.04 and features["brown_ratio"] < 0.04:
        uncertainty_reasons.append("Low plant-foliage color signature detected in frame.")
        follow_up_questions.append("Ensure the crop leaf or affected plant part fills most of the camera frame.")
    if primary_confidence < 52.0:
        uncertainty_reasons.append(
            f"Top cause confidence ({primary_confidence}%) is below the 52% certainty threshold."
        )
    if margin < 14.0:
        uncertainty_reasons.append(
            f"Close competition between {primary_cause} ({primary_confidence}%) and {top_causes[1]['cause']} ({second_confidence}%)."
        )
    if not visible_symptoms.strip():
        follow_up_questions.append("What visible symptoms do you see (spots, yellowing, curling, or wilting)?")
    if recent_rainfall_mm == 0 and "unknown" in (recent_irrigation or "").lower():
        follow_up_questions.append("When was the crop last irrigated and how much recent rainfall occurred?")

    is_uncertain = len(uncertainty_reasons) > 0
    if is_uncertain and not follow_up_questions:
        follow_up_questions = [
            "Please share soil moisture/test details and recent rainfall in your village.",
            "Upload an additional close-up photo of both upper and lower leaf surfaces.",
        ]

    lib = CAUSE_LIBRARY[primary_cause]

    # Build Crop-to-Resource Intelligence Loop Signal for AgriBalance
    agribalance_signal = {
        "crop_name": crop_name,
        "growth_stage": growth_stage,
        "detected_issue": primary_cause,
        "issue_category": primary_category,
        "confidence": primary_confidence,
        "is_uncertain": is_uncertain,
        "water_action": lib["water_action"],
        "budget_focus": lib["budget_focus"],
        "tradeoff_note": _build_tradeoff_note(crop_name, primary_cause, primary_category, is_uncertain),
    }

    return {
        "model_mode": model_mode,
        "model_version": model_version,
        "is_demo_model": not _external_model_available(),
        "top_causes": top_causes,
        "primary_cause": primary_cause,
        "primary_category": primary_category,
        "primary_confidence": primary_confidence,
        "is_uncertain": is_uncertain,
        "uncertainty_reasons": uncertainty_reasons,
        "follow_up_questions": follow_up_questions,
        "symptoms": lib["symptoms"],
        "reasons": lib["reasons"],
        "preventive_measures": lib["preventive_measures"],
        "safe_guidance": lib["safe_guidance"],
        "next_steps": lib["next_steps"],
        "expert_verification_recommended": is_uncertain or primary_category == "Plant Disease",
        "cv_metrics": {k: round(v, 3) for k, v in features.items()},
        "agribalance_signal": agribalance_signal,
    }


def _build_tradeoff_note(crop_name: str, cause: str, category: str, is_uncertain: bool) -> str:
    if is_uncertain:
        return (
            f"Diagnosis for {crop_name} is uncertain ({cause} leading). Avoid drastic irrigation changes until "
            "an agricultural expert verifies or additional field context is provided."
        )
    if category == "Weather Stress":
        return (
            f"{crop_name} shows signs of Heat & Moisture Stress. AgriBalance should prioritize targeted root-zone "
            "irrigation and mulching budget while balancing water needs of your other crops."
        )
    if category == "Plant Disease":
        return (
            f"{crop_name} shows possible {cause}. Adding extra water can worsen fungal spread—AgriBalance will "
            "cap excess irrigation here and reallocate saved water to moisture-stressed crops while reserving budget for field care."
        )
    if category == "Nutrient Deficiency":
        return (
            f"{crop_name} indicates possible {cause}. Flooding with extra water will leach nutrients further; "
            "AgriBalance should maintain moderate moisture and prioritize budget for soil testing and organic nutrition."
        )
    return f"{crop_name} appears healthy. Maintain optimal scheduled irrigation and conserve spare resources."
