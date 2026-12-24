export type Language = "en" | "hi" | "malwi";
export type UserRole = "farmer" | "expert" | "admin";

export interface AuthUser {
  id: number;
  full_name: string;
  mobile_number: string;
  email?: string | null;
  role: UserRole;
  state: string;
  district: string;
  village: string;
  preferred_language: Language;
  total_land_area: number;
  soil_type: string;
  green_points: number;
  specialization?: string | null;
  is_active: boolean;
  created_at?: string;
}

export interface CropRecord {
  id?: number;
  crop_name: string;
  variety?: string;
  area_acres: number;
  growth_stage: string;
  water_requirement_liters: number;
  fertilizer_requirement_kg?: number;
  budget_requirement_inr: number;
  priority: number;
  health_status?: string;
  sowing_date?: string;
  soil_type?: string;
  health_category?: string | null;
  health_issue?: string | null;
}

export interface TopCause {
  cause: string;
  category: string;
  confidence: number;
}

export interface AgriBalanceSignal {
  crop_name: string;
  growth_stage: string;
  detected_issue: string;
  issue_category: string;
  confidence: number;
  is_uncertain: boolean;
  water_action: string;
  budget_focus: string;
  tradeoff_note: string;
}

export interface CropScanRecord {
  id: number;
  user_id: number;
  crop_name: string;
  plant_part: string;
  growth_stage: string;
  soil_type: string;
  recent_rainfall_mm: number;
  recent_irrigation: string;
  farm_location: string;
  weather_conditions: string;
  visible_symptoms: string;
  image_path: string;
  is_demo: boolean;
  farmer_feedback?: string | null;
  created_at: string;
  diagnosis?: {
    model_mode: string;
    model_version: string;
    is_demo_model: boolean;
    top_causes: TopCause[];
    primary_cause: string;
    primary_category: string;
    primary_confidence: number;
    is_uncertain: boolean;
    uncertainty_reasons: string[];
    follow_up_questions: string[];
    symptoms: string[];
    preventive_measures: string[];
    safe_guidance: string[];
    next_steps: string[];
    expert_verification_recommended: boolean;
    agribalance_signal: AgriBalanceSignal;
  } | null;
  expert_verification?: {
    status: string;
    verified_diagnosis?: string | null;
    expert_comments?: string | null;
    recommended_actions?: string | null;
    resource_adjustment_advice?: string | null;
    updated_at?: string | null;
  } | null;
}

export interface WeatherForecastDay {
  date: string;
  temp_max: number;
  temp_min: number;
  rain_mm: number;
  rain_prob: number;
  condition: string;
}

export interface WeatherData {
  location_name: string;
  latitude: number;
  longitude: number;
  temperature_c: number;
  humidity_pct: number;
  rainfall_mm: number;
  rainfall_probability_pct: number;
  wind_speed_kmh: number;
  condition_text: string;
  forecast: WeatherForecastDay[];
  source_mode: string;
  is_live: boolean;
  status_message: string;
  fetched_at: string;
}

export interface TradeoffImpactRow {
  crop_name: string;
  before_water_liters: number;
  after_water_liters: number;
  delta_water_liters: number;
  before_satisfaction_pct: number;
  after_satisfaction_pct: number;
  after_unmet_water_liters: number;
}

export interface TradeoffAnalysis {
  target_crop: string;
  shift_water_liters: number;
  summary: string;
  impacts: TradeoffImpactRow[];
}

export interface AllocationRow {
  crop_name: string;
  area_acres: number;
  growth_stage: string;
  priority: number;
  priority_label?: string;
  crop_weight?: number;
  raw_water_requirement_liters: number;
  effective_water_requirement_liters: number;
  optimised_water_liters: number;
  unmet_water_liters: number;
  water_satisfaction_pct: number;
  required_fertilizer_kg: number;
  allocated_fertilizer_kg: number;
  unmet_fertilizer_kg: number;
  fertilizer_satisfaction_pct: number;
  budget_requirement_inr: number;
  optimised_budget_inr: number;
  unmet_budget_inr: number;
  budget_satisfaction_pct: number;
  overall_satisfaction_pct: number;
  decision_reason?: string;
  health_issue?: string | null;
  irrigation_efficiency?: number;
}

export interface FixedVsSmartRow {
  crop_name: string;
  fixed_water_liters: number;
  optimised_water_liters: number;
  fixed_unmet_water_liters: number;
  optimised_unmet_water_liters: number;
  fixed_fertilizer_kg: number;
  optimised_fertilizer_kg: number;
  fixed_unmet_fertilizer_kg: number;
  optimised_unmet_fertilizer_kg: number;
  fixed_budget_inr: number;
  optimised_budget_inr: number;
  fixed_unmet_budget_inr: number;
  optimised_unmet_budget_inr: number;
}

export interface OptimiseResult {
  solver_status: string;
  weather_scenario: string;
  expected_rainfall_mm: number;
  irrigation_availability: string;
  total_water_available: number;
  total_water_used: number;
  remaining_water_liters: number;
  water_utilization_pct: number;
  total_fertilizer_available: number;
  total_fertilizer_used: number;
  remaining_fertilizer_kg: number;
  fertilizer_utilization_pct: number;
  total_budget_available: number;
  total_budget_used: number;
  remaining_budget_inr: number;
  budget_utilization_pct: number;
  total_land_available_acres?: number;
  total_land_allocated_acres?: number;
  land_utilization_pct?: number;
  land_warning?: string | null;
  unmet_water_total: number;
  unmet_fertilizer_total: number;
  unmet_budget_total: number;
  overall_farm_satisfaction_pct: number;
  fixed_totals: {
    water_used: number;
    fertilizer_used: number;
    budget_used: number;
    unmet_water: number;
    unmet_fertilizer: number;
    unmet_budget: number;
  };
  allocations: AllocationRow[];
  fixed_vs_smart: FixedVsSmartRow[];
  explanations: string[];
  tradeoff_analyses: TradeoffAnalysis[];
  model_assumptions: string[];
  intelligence_loop_summary: string;
}

export interface ScenarioCompareResponse {
  comparison_id: number | null;
  scenario_a: OptimiseResult;
  scenario_b: OptimiseResult;
  comparison_summary: {
    water_delta: number;
    fertilizer_delta: number;
    budget_delta: number;
    unmet_water_delta: number;
    unmet_fertilizer_delta: number;
    unmet_budget_delta: number;
    satisfaction_delta: number;
  };
  plan_a_id: number | null;
  plan_b_id: number | null;
}
