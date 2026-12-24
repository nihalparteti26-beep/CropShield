from typing import Optional, List, Dict, Any
from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=2, max_length=120)
    mobile_number: str = Field(..., min_length=10, max_length=15)
    email: Optional[str] = None
    role: str = Field(default="farmer")
    state: str = Field(default="Madhya Pradesh")
    district: str = Field(default="Indore")
    village: str = Field(default="Sanwer")
    preferred_language: str = Field(default="en")
    total_land_area: float = Field(default=5.0, gt=0)
    soil_type: str = Field(default="Black Cotton Soil (Vertisol)")
    password: str = Field(..., min_length=8, max_length=72)
    confirm_password: str = Field(..., min_length=8, max_length=72)


class LoginRequest(BaseModel):
    identifier: str = Field(..., min_length=3)  # mobile or email
    password: str = Field(..., min_length=4)


class ForgotPasswordRequest(BaseModel):
    identifier: str


class ResetPasswordRequest(BaseModel):
    identifier: str
    reset_token: str
    new_password: str = Field(..., min_length=8, max_length=72)


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    email: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    preferred_language: Optional[str] = None
    total_land_area: Optional[float] = None
    soil_type: Optional[str] = None


class FarmUpdateRequest(BaseModel):
    name: Optional[str] = None
    state: Optional[str] = None
    district: Optional[str] = None
    village: Optional[str] = None
    total_area_acres: Optional[float] = None
    soil_type: Optional[str] = None
    irrigation_source: Optional[str] = None
    available_water_liters: Optional[float] = None
    remaining_budget_inr: Optional[float] = None


class SoilUpdateRequest(BaseModel):
    soil_type: Optional[str] = None
    ph_level: Optional[float] = None
    moisture_pct: Optional[float] = None
    organic_carbon_pct: Optional[float] = None
    nitrogen_level: Optional[str] = None
    phosphorus_level: Optional[str] = None
    potassium_level: Optional[str] = None
    notes: Optional[str] = None


class CropCreateRequest(BaseModel):
    crop_name: str
    variety: str = "Standard"
    area_acres: float = Field(..., gt=0)
    growth_stage: str = "Vegetative"
    water_requirement_liters: float = Field(..., gt=0)
    budget_requirement_inr: float = Field(..., gt=0)
    priority: int = Field(default=2, ge=1, le=3)
    health_status: str = "Healthy"
    sowing_date: Optional[str] = None


class CropUpdateRequest(BaseModel):
    crop_name: Optional[str] = None
    variety: Optional[str] = None
    area_acres: Optional[float] = None
    growth_stage: Optional[str] = None
    water_requirement_liters: Optional[float] = None
    budget_requirement_inr: Optional[float] = None
    priority: Optional[int] = None
    health_status: Optional[str] = None


class ScanFeedbackRequest(BaseModel):
    farmer_feedback: str


class CropAllocationInput(BaseModel):
    crop_name: str
    area_acres: float = Field(..., gt=0)
    water_requirement_liters: float = Field(..., ge=0)
    fertilizer_requirement_kg: float = Field(default=0.0, ge=0)
    budget_requirement_inr: float = Field(..., ge=0)
    growth_stage: str = "Vegetative"
    soil_type: str = "Black Cotton Soil (Vertisol)"
    priority: int = Field(default=2, ge=1, le=3)
    health_issue: Optional[str] = None
    health_category: Optional[str] = None


class OptimiseRequest(BaseModel):
    scenario_name: str = "Smart Farm Allocation"
    total_available_water_liters: float = Field(..., ge=0)
    total_available_fertilizer_kg: Optional[float] = Field(default=None, ge=0)
    total_budget_inr: float = Field(..., ge=0)
    total_available_land_acres: Optional[float] = Field(default=None, gt=0)
    weather_scenario: str = "Normal"  # Normal | Drought | Heavy Rainfall (plus legacy aliases)
    expected_rainfall_mm: Optional[float] = Field(default=None, ge=0)
    irrigation_availability: str = "Canal & Borewell"
    crops: List[CropAllocationInput]
    linked_scan_id: Optional[int] = None
    save_plan: bool = True
    is_demo: bool = False


class ScenarioCompareRequest(BaseModel):
    title: str = "Scenario 1 (Normal) vs Scenario 2 (Drought)"
    scenario_a: OptimiseRequest
    scenario_b: OptimiseRequest
    save_plans: bool = True


class ChatMessageRequest(BaseModel):
    message: str = Field(..., min_length=1)
    language: str = "en"
    voice_input: bool = False
    session_id: str = "default"


class CommunityPostCreate(BaseModel):
    title: str = Field(..., min_length=3, max_length=180)
    content: str = Field(..., min_length=5)
    crop_name: str = "General"
    category: str = "Experience"


class CommentCreate(BaseModel):
    content: str = Field(..., min_length=2)


class ReviewCreate(BaseModel):
    target_type: str = "platform"
    rating: int = Field(..., ge=1, le=5)
    comment: str = ""
    ai_prediction_correct: Optional[bool] = None
    followed_recommendation: Optional[bool] = None
    actual_outcome: Optional[str] = None
    scan_id: Optional[int] = None


class ExpertReviewSubmit(BaseModel):
    status: str = "verified"  # verified | reviewed | needs_info
    verified_diagnosis: str
    expert_comments: str
    recommended_actions: str
    resource_adjustment_advice: str = ""


class QuizSubmitRequest(BaseModel):
    quiz_id: str
    selected_index: int


class AdminCropKnowledgeUpdate(BaseModel):
    crop_name: str
    water_per_acre_liters: float
    budget_per_acre_inr: float
    optimal_temp_range: str
    sensitive_stages: str
    drought_tolerance: str
    notes: str = ""


class AdminSettingUpdate(BaseModel):
    key: str
    value: str
    description: str = ""
