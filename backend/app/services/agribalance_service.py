from typing import Dict, Any, List, Optional
import numpy as np
from scipy.optimize import linprog


STAGE_WEIGHT = {
    "Flowering": 1.35,
    "Grain Filling": 1.40,
    "Pod Filling": 1.35,
    "Silking": 1.35,
    "Tillering": 1.15,
    "Vegetative": 1.05,
    "Seedling": 1.10,
    "Maturity": 0.85,
}

WEATHER_MULTIPLIER = {
    "Normal": 1.00,
    "Warm": 1.10,
    "Hot & Dry": 1.22,
    "Drought": 1.32,
    "Rainy": 0.82,
    "Heavy Rain": 0.72,
}

PRIORITY_WEIGHT = {
    1: 1.50,  # High priority
    2: 1.10,  # Medium priority
    3: 0.85,  # Standard priority
}


def _clean_num(val: float) -> float:
    r = round(float(val), 2)
    return 0.0 if abs(r) < 1e-4 else r


def run_agribalance_optimization(
    total_available_water_liters: float,
    total_budget_inr: float,
    weather_scenario: str,
    expected_rainfall_mm: float,
    irrigation_availability: str,
    crops: List[Dict[str, Any]],
    linked_scan_info: Optional[Dict[str, Any]] = None,
) -> Dict[str, Any]:
    """
    Solves multi-crop water & budget allocation using Linear Programming (SciPy HiGHS).
    Strictly guarantees allocated water <= total_available_water_liters and
    allocated budget <= total_budget_inr.
    Integrates Crop-to-Resource Intelligence Loop signals from CropSense AI.
    """
    if not crops:
        raise ValueError("At least one crop is required for resource optimization.")

    n = len(crops)
    weather_mult = WEATHER_MULTIPLIER.get(weather_scenario, 1.0)
    # Effective rainfall contribution: ~4046.86 m2 per acre * 1 mm rain = 4047 liters * 0.65 capture efficiency (~2630 L/acre per mm)
    rainfall_capture_per_acre = max(0.0, expected_rainfall_mm) * 2630.0

    # Irrigation availability efficiency adjustment
    irrig_lower = (irrigation_availability or "").lower()
    if "drip" in irrig_lower:
        irrigation_efficiency = 0.92
    elif "limited" in irrig_lower or "rainfed" in irrig_lower:
        irrigation_efficiency = 0.78
    else:
        irrigation_efficiency = 0.85

    effective_water_needs: List[float] = []
    effective_budget_needs: List[float] = []
    water_weights: List[float] = []
    budget_weights: List[float] = []
    crop_caps_water: List[float] = []
    intelligence_notes: List[str] = []

    linked_crop = (linked_scan_info or {}).get("crop_name", "").strip().lower()
    linked_cat = (linked_scan_info or {}).get("issue_category", "")
    linked_cause = (linked_scan_info or {}).get("primary_cause", "")
    linked_uncertain = bool((linked_scan_info or {}).get("is_uncertain", False))

    for c in crops:
        name = c["crop_name"]
        area = max(0.1, float(c["area_acres"]))
        raw_water = max(0.0, float(c["water_requirement_liters"]))
        raw_budget = max(0.0, float(c["budget_requirement_inr"]))
        stage = c.get("growth_stage", "Vegetative")
        prio = int(c.get("priority", 2))

        rain_offset = area * rainfall_capture_per_acre
        # Weather increases evapotranspiration demand, rainfall reduces net irrigation need
        adj_water = max(0.0, (raw_water * weather_mult) - rain_offset)
        adj_budget = raw_budget

        w_weight = PRIORITY_WEIGHT.get(prio, 1.0) * STAGE_WEIGHT.get(stage, 1.0)
        b_weight = PRIORITY_WEIGHT.get(prio, 1.0) * (1.05 if stage in ("Flowering", "Grain Filling", "Pod Filling") else 1.0)

        water_cap = adj_water

        # Crop-to-Resource Intelligence Loop Adjustment
        issue_cat = c.get("health_category") or (linked_cat if name.lower() == linked_crop else "")
        issue_name = c.get("health_issue") or (linked_cause if name.lower() == linked_crop else "")

        if issue_cat == "Weather Stress":
            # Heat stress: boost irrigation priority, add small mulching/moisture-retention budget if needed
            w_weight *= 1.35
            b_weight *= 1.15
            adj_water *= 1.08
            water_cap = adj_water
            intelligence_notes.append(
                f"{name}: Heat/moisture stress signal raised irrigation protection priority (+35%) while respecting other crops."
            )
        elif issue_cat == "Plant Disease":
            # Fungal disease: DO NOT solve by adding excess water! Cap water at 85% and prioritize care budget
            water_cap = adj_water * 0.85
            adj_water = water_cap
            b_weight *= 1.30
            intelligence_notes.append(
                f"{name}: Possible {issue_name or 'disease'} detected — water capped at 85% to prevent fungal spread; saved water redirected to other crops and care budget prioritized."
            )
        elif issue_cat == "Nutrient Deficiency":
            # Nutrient deficiency: avoid leaching with excess water, prioritize nutrition/soil test budget
            water_cap = adj_water * 0.92
            adj_water = water_cap
            b_weight *= 1.35
            intelligence_notes.append(
                f"{name}: Possible nutrient deficiency — irrigation moderated (92% cap) to prevent nutrient leaching; budget weight increased for soil nutrition."
            )

        effective_water_needs.append(round(adj_water, 2))
        effective_budget_needs.append(round(adj_budget, 2))
        water_weights.append(w_weight)
        budget_weights.append(b_weight)
        crop_caps_water.append(round(water_cap, 2))

    # Linear Programming formulation using SciPy HiGHS
    # Variables: [w_0..w_{n-1}, uw_0..uw_{n-1}, b_0..b_{n-1}, ub_0..ub_{n-1}]
    # Total vars = 4 * n
    # Minimize: sum(water_weights[i] * uw_i / scale_w) + sum(budget_weights[i] * ub_i / scale_b)
    # minus tiny reward epsilon * (w_i + b_i) so solver uses available budget/water up to need cleanly.
    scale_w = max(1.0, max(effective_water_needs) if effective_water_needs else 1.0)
    scale_b = max(1.0, max(effective_budget_needs) if effective_budget_needs else 1.0)

    c_obj = np.zeros(4 * n)
    for i in range(n):
        c_obj[i] = -1e-6 / scale_w  # small incentive to allocate when slack is zero
        c_obj[n + i] = water_weights[i] / scale_w
        c_obj[2 * n + i] = -1e-6 / scale_b
        c_obj[3 * n + i] = budget_weights[i] / scale_b

    # Equality constraints:
    # 1) w_i + uw_i = effective_water_needs[i]
    # 2) b_i + ub_i = effective_budget_needs[i]
    A_eq = np.zeros((2 * n, 4 * n))
    b_eq = np.zeros(2 * n)
    for i in range(n):
        A_eq[i, i] = 1.0
        A_eq[i, n + i] = 1.0
        b_eq[i] = effective_water_needs[i]

        A_eq[n + i, 2 * n + i] = 1.0
        A_eq[n + i, 3 * n + i] = 1.0
        b_eq[n + i] = effective_budget_needs[i]

    # Inequality constraints:
    # 1) sum(w_i) <= total_available_water_liters
    # 2) sum(b_i) <= total_budget_inr
    A_ub = np.zeros((2, 4 * n))
    b_ub = np.array([float(total_available_water_liters), float(total_budget_inr)], dtype=float)
    for i in range(n):
        A_ub[0, i] = 1.0
        A_ub[1, 2 * n + i] = 1.0

    bounds = []
    for i in range(n):
        bounds.append((0.0, crop_caps_water[i]))
    for i in range(n):
        bounds.append((0.0, effective_water_needs[i]))
    for i in range(n):
        bounds.append((0.0, effective_budget_needs[i]))
    for i in range(n):
        bounds.append((0.0, effective_budget_needs[i]))

    res = linprog(c_obj, A_ub=A_ub, b_ub=b_ub, A_eq=A_eq, b_eq=b_eq, bounds=bounds, method="highs")

    if not res.success:
        raise RuntimeError(f"Optimization solver failed: {res.message}")

    x = res.x
    opt_water = [_clean_num(x[i]) for i in range(n)]
    unmet_water = [_clean_num(x[n + i]) for i in range(n)]
    opt_budget = [_clean_num(x[2 * n + i]) for i in range(n)]
    unmet_budget = [_clean_num(x[3 * n + i]) for i in range(n)]

    # Fixed (Naive Proportional-to-Area) Allocation for honest Fixed vs Smart Comparison
    total_area = sum(float(c["area_acres"]) for c in crops)
    total_raw_water_req = sum(effective_water_needs)
    total_raw_budget_req = sum(effective_budget_needs)

    fixed_water_pool = min(float(total_available_water_liters), total_raw_water_req)
    fixed_budget_pool = min(float(total_budget_inr), total_raw_budget_req)

    allocations = []
    fixed_vs_smart = []

    for i, c in enumerate(crops):
        area_share = float(c["area_acres"]) / total_area if total_area > 0 else 1.0 / n
        # Naive fixed rule divides available pool purely by land area without growth stage, priority, or health awareness
        fix_w = round(min(effective_water_needs[i], float(total_available_water_liters) * area_share), 2)
        fix_b = round(min(effective_budget_needs[i], float(total_budget_inr) * area_share), 2)

        fix_unmet_w = round(max(0.0, effective_water_needs[i] - fix_w), 2)
        fix_unmet_b = round(max(0.0, effective_budget_needs[i] - fix_b), 2)

        w_sat_pct = round((opt_water[i] / effective_water_needs[i] * 100.0) if effective_water_needs[i] > 0 else 100.0, 1)
        b_sat_pct = round((opt_budget[i] / effective_budget_needs[i] * 100.0) if effective_budget_needs[i] > 0 else 100.0, 1)

        allocations.append({
            "crop_name": c["crop_name"],
            "area_acres": float(c["area_acres"]),
            "growth_stage": c.get("growth_stage", "Vegetative"),
            "priority": int(c.get("priority", 2)),
            "raw_water_requirement_liters": round(float(c["water_requirement_liters"]), 2),
            "effective_water_requirement_liters": effective_water_needs[i],
            "optimised_water_liters": opt_water[i],
            "unmet_water_liters": unmet_water[i],
            "water_satisfaction_pct": w_sat_pct,
            "budget_requirement_inr": effective_budget_needs[i],
            "optimised_budget_inr": opt_budget[i],
            "unmet_budget_inr": unmet_budget[i],
            "budget_satisfaction_pct": b_sat_pct,
            "health_issue": c.get("health_issue") or (linked_cause if c["crop_name"].lower() == linked_crop else None),
            "irrigation_efficiency": irrigation_efficiency,
        })

        fixed_vs_smart.append({
            "crop_name": c["crop_name"],
            "fixed_water_liters": fix_w,
            "optimised_water_liters": opt_water[i],
            "fixed_unmet_water_liters": fix_unmet_w,
            "optimised_unmet_water_liters": unmet_water[i],
            "fixed_budget_inr": fix_b,
            "optimised_budget_inr": opt_budget[i],
            "fixed_unmet_budget_inr": fix_unmet_b,
            "optimised_unmet_budget_inr": unmet_budget[i],
        })

    total_w_used = round(sum(opt_water), 2)
    total_b_used = round(sum(opt_budget), 2)
    total_unmet_w = round(sum(unmet_water), 2)
    total_unmet_b = round(sum(unmet_budget), 2)
    remaining_w = round(max(0.0, float(total_available_water_liters) - total_w_used), 2)
    remaining_b = round(max(0.0, float(total_budget_inr) - total_b_used), 2)

    fixed_total_w_used = round(sum(r["fixed_water_liters"] for r in fixed_vs_smart), 2)
    fixed_total_b_used = round(sum(r["fixed_budget_inr"] for r in fixed_vs_smart), 2)
    fixed_total_unmet_w = round(sum(r["fixed_unmet_water_liters"] for r in fixed_vs_smart), 2)
    fixed_total_unmet_b = round(sum(r["fixed_unmet_budget_inr"] for r in fixed_vs_smart), 2)

    explanations = _generate_explanations(
        allocations=allocations,
        fixed_vs_smart=fixed_vs_smart,
        weather_scenario=weather_scenario,
        expected_rainfall_mm=expected_rainfall_mm,
        total_w_used=total_w_used,
        remaining_w=remaining_w,
        total_b_used=total_b_used,
        remaining_b=remaining_b,
        total_unmet_w=total_unmet_w,
        total_unmet_b=total_unmet_b,
    )

    loop_summary = " ".join(intelligence_notes) if intelligence_notes else (
        "No active crop health stress override applied; allocation optimised using growth stage, priority, weather, and rainfall."
    )
    if linked_uncertain and linked_scan_info:
        loop_summary += " Note: Linked CropSense scan was flagged as uncertain; consider expert verification before final field changes."

    return {
        "solver_status": "Optimal (SciPy HiGHS Linear Programming)",
        "weather_scenario": weather_scenario,
        "expected_rainfall_mm": expected_rainfall_mm,
        "irrigation_availability": irrigation_availability,
        "total_water_available": round(float(total_available_water_liters), 2),
        "total_water_used": total_w_used,
        "remaining_water_liters": remaining_w,
        "total_budget_available": round(float(total_budget_inr), 2),
        "total_budget_used": total_b_used,
        "remaining_budget_inr": remaining_b,
        "unmet_water_total": total_unmet_w,
        "unmet_budget_total": total_unmet_b,
        "fixed_totals": {
            "water_used": fixed_total_w_used,
            "budget_used": fixed_total_b_used,
            "unmet_water": fixed_total_unmet_w,
            "unmet_budget": fixed_total_unmet_b,
        },
        "allocations": allocations,
        "fixed_vs_smart": fixed_vs_smart,
        "explanations": explanations,
        "intelligence_loop_summary": loop_summary,
    }


def _generate_explanations(
    allocations: List[Dict[str, Any]],
    fixed_vs_smart: List[Dict[str, Any]],
    weather_scenario: str,
    expected_rainfall_mm: float,
    total_w_used: float,
    remaining_w: float,
    total_b_used: float,
    remaining_b: float,
    total_unmet_w: float,
    total_unmet_b: float,
) -> List[str]:
    notes: List[str] = []
    if weather_scenario in ("Drought", "Hot & Dry") or expected_rainfall_mm < 10:
        notes.append(
            f"Due to {weather_scenario.lower()} weather and low expected rainfall ({expected_rainfall_mm} mm), "
            "the LP optimiser shifted limited water toward sensitive growth stages and high-priority crops."
        )
    else:
        notes.append(
            f"Under {weather_scenario} conditions with {expected_rainfall_mm} mm expected rainfall, "
            "natural rainfall contribution was factored in before allocating irrigation water."
        )

    boosted = [
        f["crop_name"]
        for f in fixed_vs_smart
        if f["optimised_water_liters"] > f["fixed_water_liters"] + 500
    ]
    trimmed = [
        f["crop_name"]
        for f in fixed_vs_smart
        if f["optimised_water_liters"] + 500 < f["fixed_water_liters"]
    ]
    if boosted:
        notes.append(f"Crops receiving more water than fixed area-split: {', '.join(boosted)}.")
    if trimmed:
        notes.append(f"Crops receiving less water to protect higher-need plots or prevent over-watering: {', '.join(trimmed)}.")

    notes.append(
        f"Total water allocated: {total_w_used:,.0f} L (Remaining reserve: {remaining_w:,.0f} L). "
        f"Total budget allocated: ₹{total_b_used:,.0f} (Remaining reserve: ₹{remaining_b:,.0f})."
    )

    unmet_crops = [a["crop_name"] for a in allocations if a["unmet_water_liters"] > 100 or a["unmet_budget_inr"] > 50]
    if unmet_crops:
        notes.append(
            f"Unmet requirements remain for {', '.join(unmet_crops)} "
            f"(Total unmet water: {total_unmet_w:,.0f} L, unmet budget: ₹{total_unmet_b:,.0f})."
        )
    else:
        notes.append("All crop water and budget requirements are 100% satisfied within available farm limits.")
    return notes
