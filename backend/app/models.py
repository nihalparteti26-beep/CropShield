from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    Boolean,
    DateTime,
    Text,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import relationship
from .database import Base


def utcnow():
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    full_name = Column(String(120), nullable=False)
    mobile_number = Column(String(20), unique=True, index=True, nullable=False)
    email = Column(String(150), unique=True, index=True, nullable=True)
    role = Column(String(30), default="farmer", nullable=False)  # farmer | expert | admin
    state = Column(String(80), default="Madhya Pradesh")
    district = Column(String(80), default="Indore")
    village = Column(String(100), default="Sanwer")
    preferred_language = Column(String(20), default="en")  # en | hi | malwi
    total_land_area = Column(Float, default=5.0)
    soil_type = Column(String(60), default="Black Cotton Soil (Vertisol)")
    password_hash = Column(String(255), nullable=False)
    reset_token = Column(String(120), nullable=True)
    is_active = Column(Boolean, default=True)
    green_points = Column(Integer, default=0)
    specialization = Column(String(120), nullable=True)  # For experts
    created_at = Column(DateTime, default=utcnow)

    farms = relationship("Farm", back_populates="owner", cascade="all, delete-orphan")


class Farm(Base):
    __tablename__ = "farms"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    name = Column(String(120), default="My Smart Farm")
    state = Column(String(80), default="Madhya Pradesh")
    district = Column(String(80), default="Indore")
    village = Column(String(100), default="Sanwer")
    total_area_acres = Column(Float, default=5.0)
    soil_type = Column(String(60), default="Black Cotton Soil (Vertisol)")
    irrigation_source = Column(String(80), default="Borewell + Canal")
    available_water_liters = Column(Float, default=250000.0)
    remaining_budget_inr = Column(Float, default=45000.0)
    latitude = Column(Float, default=22.9676)
    longitude = Column(Float, default=75.8267)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    owner = relationship("User", back_populates="farms")
    crops = relationship("Crop", back_populates="farm", cascade="all, delete-orphan")


class Crop(Base):
    __tablename__ = "crops"

    id = Column(Integer, primary_key=True, index=True)
    farm_id = Column(Integer, ForeignKey("farms.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    crop_name = Column(String(80), nullable=False)
    variety = Column(String(80), default="Standard")
    area_acres = Column(Float, nullable=False, default=1.0)
    growth_stage = Column(String(60), default="Vegetative")
    water_requirement_liters = Column(Float, default=80000.0)
    budget_requirement_inr = Column(Float, default=12000.0)
    priority = Column(Integer, default=2)  # 1 (highest) - 3 (standard)
    health_status = Column(String(60), default="Healthy")
    sowing_date = Column(String(30), nullable=True)
    created_at = Column(DateTime, default=utcnow)

    farm = relationship("Farm", back_populates="crops")


class CropScan(Base):
    __tablename__ = "crop_scans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    farm_id = Column(Integer, ForeignKey("farms.id"), nullable=True)
    crop_id = Column(Integer, ForeignKey("crops.id"), nullable=True)
    crop_name = Column(String(80), nullable=False)
    plant_part = Column(String(40), default="Leaf")
    growth_stage = Column(String(60), default="Vegetative")
    soil_type = Column(String(60), default="Black Cotton Soil (Vertisol)")
    recent_rainfall_mm = Column(Float, default=0.0)
    recent_irrigation = Column(String(60), default="Moderate (3-5 days ago)")
    farm_location = Column(String(140), default="Indore, Madhya Pradesh")
    weather_conditions = Column(String(140), default="Warm & Dry (34°C)")
    visible_symptoms = Column(Text, default="")
    image_path = Column(String(255), nullable=False)
    is_demo = Column(Boolean, default=False)
    farmer_feedback = Column(Text, nullable=True)
    created_at = Column(DateTime, default=utcnow)

    diagnosis = relationship("CropDiagnosisResult", back_populates="scan", uselist=False, cascade="all, delete-orphan")
    expert_verification = relationship("ExpertVerification", back_populates="scan", uselist=False, cascade="all, delete-orphan")


class CropDiagnosisResult(Base):
    __tablename__ = "crop_diagnosis_results"

    id = Column(Integer, primary_key=True, index=True)
    scan_id = Column(Integer, ForeignKey("crop_scans.id"), unique=True, nullable=False)
    model_mode = Column(String(60), default="demo_cv_inference")
    model_version = Column(String(80), default="CropSense-DemoCV-v1.0")
    top_causes_json = Column(JSON, nullable=False)
    primary_cause = Column(String(120), nullable=False)
    primary_category = Column(String(60), nullable=False)
    primary_confidence = Column(Float, nullable=False)
    is_uncertain = Column(Boolean, default=False)
    uncertainty_reasons_json = Column(JSON, default=list)
    follow_up_questions_json = Column(JSON, default=list)
    symptoms_json = Column(JSON, default=list)
    preventive_measures_json = Column(JSON, default=list)
    safe_guidance_json = Column(JSON, default=list)
    next_steps_json = Column(JSON, default=list)
    expert_verification_recommended = Column(Boolean, default=False)
    agribalance_signal_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)

    scan = relationship("CropScan", back_populates="diagnosis")


class SoilInformation(Base):
    __tablename__ = "soil_information"

    id = Column(Integer, primary_key=True, index=True)
    farm_id = Column(Integer, ForeignKey("farms.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    soil_type = Column(String(80), default="Black Cotton Soil (Vertisol)")
    ph_level = Column(Float, default=7.1)
    moisture_pct = Column(Float, default=38.0)
    organic_carbon_pct = Column(Float, default=0.62)
    nitrogen_level = Column(String(40), default="Medium")
    phosphorus_level = Column(String(40), default="Medium")
    potassium_level = Column(String(40), default="Adequate")
    notes = Column(Text, default="")
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class WeatherRecord(Base):
    __tablename__ = "weather_records"

    id = Column(Integer, primary_key=True, index=True)
    location_name = Column(String(140), index=True, nullable=False)
    latitude = Column(Float, default=22.9676)
    longitude = Column(Float, default=75.8267)
    temperature_c = Column(Float, nullable=False)
    humidity_pct = Column(Float, nullable=False)
    rainfall_mm = Column(Float, default=0.0)
    rainfall_probability_pct = Column(Float, default=15.0)
    wind_speed_kmh = Column(Float, default=12.0)
    condition_text = Column(String(100), default="Clear & Warm")
    forecast_json = Column(JSON, default=list)
    source_mode = Column(String(40), default="open_meteo_live")  # open_meteo_live | openweather_live | demo_fallback
    fetched_at = Column(DateTime, default=utcnow)


class ResourceInput(Base):
    __tablename__ = "resource_inputs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    farm_id = Column(Integer, ForeignKey("farms.id"), nullable=True)
    total_available_water_liters = Column(Float, nullable=False)
    total_available_fertilizer_kg = Column(Float, default=0.0)
    total_budget_inr = Column(Float, nullable=False)
    total_available_land_acres = Column(Float, nullable=True)
    weather_scenario = Column(String(60), default="Normal")
    expected_rainfall_mm = Column(Float, default=5.0)
    irrigation_availability = Column(String(60), default="Canal & Borewell")
    crop_inputs_json = Column(JSON, nullable=False)
    linked_scan_id = Column(Integer, ForeignKey("crop_scans.id"), nullable=True)
    created_at = Column(DateTime, default=utcnow)


class AllocationPlan(Base):
    __tablename__ = "allocation_plans"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    resource_input_id = Column(Integer, ForeignKey("resource_inputs.id"), nullable=False)
    scenario_name = Column(String(120), default="Custom Farm Plan")
    solver_status = Column(String(60), default="Optimal (SciPy HiGHS LP)")
    total_water_available = Column(Float, nullable=False)
    total_water_used = Column(Float, nullable=False)
    total_fertilizer_available = Column(Float, default=0.0)
    total_fertilizer_used = Column(Float, default=0.0)
    total_budget_available = Column(Float, nullable=False)
    total_budget_used = Column(Float, nullable=False)
    unmet_water_total = Column(Float, nullable=False)
    unmet_fertilizer_total = Column(Float, default=0.0)
    unmet_budget_total = Column(Float, nullable=False)
    overall_satisfaction_pct = Column(Float, default=0.0)
    allocations_json = Column(JSON, nullable=False)
    fixed_vs_smart_json = Column(JSON, nullable=False)
    explanations_json = Column(JSON, nullable=False)
    intelligence_loop_summary = Column(Text, nullable=True)
    is_demo = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class ScenarioComparison(Base):
    __tablename__ = "scenario_comparisons"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(140), default="Normal vs Drought Comparison")
    scenario_a_id = Column(Integer, ForeignKey("allocation_plans.id"), nullable=False)
    scenario_b_id = Column(Integer, ForeignKey("allocation_plans.id"), nullable=False)
    comparison_summary_json = Column(JSON, default=dict)
    created_at = Column(DateTime, default=utcnow)


class ChatHistory(Base):
    __tablename__ = "chat_history"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    session_id = Column(String(80), default="default", index=True)
    sender = Column(String(20), nullable=False)  # user | assistant
    message = Column(Text, nullable=False)
    language = Column(String(20), default="en")
    voice_input = Column(Boolean, default=False)
    context_snapshot_json = Column(JSON, default=dict)
    model_mode = Column(String(40), default="demo_contextual")
    created_at = Column(DateTime, default=utcnow)


class CommunityPost(Base):
    __tablename__ = "community_posts"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(180), nullable=False)
    content = Column(Text, nullable=False)
    crop_name = Column(String(80), default="General")
    category = Column(String(60), default="Experience")  # Question | Experience | Water Saving | Crop Health
    image_path = Column(String(255), nullable=True)
    likes_count = Column(Integer, default=0)
    liked_by_json = Column(JSON, default=list)
    is_expert_answered = Column(Boolean, default=False)
    is_moderated = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class Comment(Base):
    __tablename__ = "comments"

    id = Column(Integer, primary_key=True, index=True)
    post_id = Column(Integer, ForeignKey("community_posts.id"), nullable=False, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    content = Column(Text, nullable=False)
    is_expert_reply = Column(Boolean, default=False)
    created_at = Column(DateTime, default=utcnow)


class Review(Base):
    __tablename__ = "reviews"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    target_type = Column(String(40), default="platform")  # cropsense | agribalance | chatbot | platform
    rating = Column(Integer, nullable=False)
    comment = Column(Text, default="")
    ai_prediction_correct = Column(Boolean, nullable=True)
    followed_recommendation = Column(Boolean, nullable=True)
    actual_outcome = Column(Text, nullable=True)
    expert_verified = Column(Boolean, default=False)
    is_approved = Column(Boolean, default=True)
    scan_id = Column(Integer, ForeignKey("crop_scans.id"), nullable=True)
    created_at = Column(DateTime, default=utcnow)


class ExpertVerification(Base):
    __tablename__ = "expert_verifications"

    id = Column(Integer, primary_key=True, index=True)
    scan_id = Column(Integer, ForeignKey("crop_scans.id"), unique=True, nullable=False)
    expert_id = Column(Integer, ForeignKey("users.id"), nullable=True)
    status = Column(String(40), default="pending")  # pending | reviewed | verified | needs_info
    verified_diagnosis = Column(String(140), nullable=True)
    expert_comments = Column(Text, nullable=True)
    recommended_actions = Column(Text, nullable=True)
    resource_adjustment_advice = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)

    scan = relationship("CropScan", back_populates="expert_verification")


class Reward(Base):
    __tablename__ = "rewards"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    points = Column(Integer, nullable=False)
    action_type = Column(String(80), nullable=False)
    description = Column(String(220), nullable=False)
    created_at = Column(DateTime, default=utcnow)


class Badge(Base):
    __tablename__ = "badges"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    badge_code = Column(String(60), nullable=False)
    badge_name = Column(String(100), nullable=False)
    badge_description = Column(String(220), nullable=False)
    awarded_at = Column(DateTime, default=utcnow)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, index=True)
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    category = Column(String(40), default="alert")  # alert | weather | expert | reward | system
    is_read = Column(Boolean, default=False)
    action_link = Column(String(120), nullable=True)
    created_at = Column(DateTime, default=utcnow)


class CropKnowledge(Base):
    __tablename__ = "crop_knowledge"

    id = Column(Integer, primary_key=True, index=True)
    crop_name = Column(String(80), unique=True, nullable=False)
    water_per_acre_liters = Column(Float, nullable=False)
    budget_per_acre_inr = Column(Float, nullable=False)
    optimal_temp_range = Column(String(50), default="20°C - 32°C")
    sensitive_stages = Column(String(140), default="Flowering, Grain Filling")
    drought_tolerance = Column(String(40), default="Medium")
    notes = Column(Text, default="")
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)


class AppSetting(Base):
    __tablename__ = "app_settings"

    id = Column(Integer, primary_key=True, index=True)
    key = Column(String(80), unique=True, nullable=False)
    value = Column(String(255), nullable=False)
    description = Column(String(220), default="")
    updated_at = Column(DateTime, default=utcnow, onupdate=utcnow)
