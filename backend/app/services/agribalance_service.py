from typing import Dict, Any, List, Optional, Tuple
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

SENSITIVE_STAGES = {"Flowering", "Grain Filling", "Pod Filling", "Silking"}

WEATHER_ALIAS = {
    "normal": "Normal",
    "normal weather": "Normal",
    "warm": "Warm",
    "hot & dry": "Hot & Dry",
    "hot and dry": "Hot & Dry",
    "drought": "Drought",
    "drought / dry weather": "Drought",
    "dry": "Drought",
    "rainy": "Rainy",
    "heavy rain": "Heavy Rainfall",
    "heavy rainfall": "Heavy Rainfall",
}

WEATHER_MULTIPLIER = {
    "Normal": 1.00,
    "Warm": 1.10,
    "Hot & Dry": 1.20,
    "Drought": 1.25,
    "Rainy": 0.82,
    "Heavy Rainfall": 0.75,
}

DEFAULT_RAINFALL_MM = {
    "Normal": 5.0,
    "Warm": 2.0,
    "Hot & Dry": 0.0,
    "Drought": 0.0,
    "Rainy": 15.0,
    "Heavy Rainfall": 25.0,
}

# Max share of weather-adjusted water need that effective rainfall can offset in one planning cycle
MAX_RAINFALL_OFFSET_SHARE = {
    "Normal": 0.45,
    "Warm": 0.35,
    "Hot & Dry": 0.25,
    "Drought": 0.25,
    "Rainy": 0.55,
    "Heavy Rainfall": 0.65,
}

PRIORITY_WEIGHT = {
    1: 1.50,  # High priority
    2: 1.10,  # Medium priority
    3: 0.85,  # Low / Standard priority
}

PRIORITY_LABEL = {
    1: "High",
    2: "Medium",
    3: "Low",
}


def normalize_weather_scenario(weather_scenario: Optional[str]) -> str:
    key = (weather_scenario or "Normal").strip().lower()
    return WEATHER_ALIAS.get(key, "Normal")


def _clean_num(val: float) -> float:
    r = round(float(val), 2)
    return 0.0 if abs(r) < 1e-4 else r


def _enforce_capacity_after_rounding(values: List[float], capacity: float) -> List[float]:
    """Guarantees sum(values) <= capacity even after 2-decimal rounding."""
    cap = max(0.0, round(float(capacity), 2))
    out = [max(0.0, _clean_num(v)) for v in values]
    excess = round(sum(out) - cap, 2)
    if excess > 0:
        # Subtract tiny rounding overflow from the largest allocation first
        for idx in sorted(range(len(out)), key=lambda i: out[i], reverse=True):
            if excess <= 0:
                break
            take = min(out[idx], excess)
            out[idx] = _clean_num(out[idx] - take)
            excess = round(excess - take, 2)
    return out


def _solve_lp_core(
    effective_water_needs: List[float],
    effective_fert_needs: List[float],
    effective_budget_needs: List[float],
    crop_caps_water: List[float],
    water_weights: List[float],
    fert_weights: List[float],
    budget_weights: List[float],
    avail_water: float,
    avail_fert: float,
    avail_budget: float,
    min_water_bounds: Optional[List[float]] = None,
) -> Tuple[List[float], List[float], List[float], List[float], List[float], List[float]]:
    """
    Solves the 3-resource (water, fertilizer, budget) Linear Program using SciPy HiGHS.

    Variables (6 * n):
      [0..n-1]       allocated water w_i (L)
      [n..2n-1]      unmet water uw_i (L)
      [2n..3n-1]     allocated fertilizer f_i (kg)
      [3n..4n-1]     unmet fertilizer uf_i (kg)
      [4n..5n-1]     allocated budget b_i (INR)
      [5n..6n-1]     unmet budget ub_i (INR)
    """
    n = len(effective_water_needs)
    scale_w = max(1.0, sum(effective_water_needs))
    scale_f = max(1.0, sum(effective_fert_needs))
    scale_b = max(1.0, sum(effective_budget_needs))

    c_obj = np.zeros(6 * n, dtype=float)
    for i in range(n):
        c_obj[i] = -1e-6 / scale_w
        c_obj[n + i] = water_weights[i] / scale_w
        c_obj[2 * n + i] = -1e-6 / scale_f
        c_obj[3 * n + i] = fert_weights[i] / scale_f
        c_obj[4 * n + i] = -1e-6 / scale_b
        c_obj[5 * n + i] = budget_weights[i] / scale_b

    # Equality constraints: allocated + unmet == effective requirement
    A_eq = np.zeros((3 * n, 6 * n), dtype=float)
    b_eq = np.zeros(3 * n, dtype=float)
    for i in range(n):
        A_eq[i, i] = 1.0
        A_eq[i, n + i] = 1.0
        b_eq[i] = effective_water_needs[i]

        A_eq[n + i, 2 * n + i] = 1.0
        A_eq[n + i, 3 * n + i] = 1.0
        b_eq[n + i] = effective_fert_needs[i]

        A_eq[2 * n + i, 4 * n + i] = 1.0
        A_eq[2 * n + i, 5 * n + i] = 1.0
        b_eq[2 * n + i] = effective_budget_needs[i]

    # Inequality constraints: total allocated <= total available
    A_ub = np.zeros((3, 6 * n), dtype=float)
    b_ub = np.array([max(0.0, float(avail_water)), max(0.0, float(avail_fert)), max(0.0, float(avail_budget))], dtype=float)
    for i in range(n):
        A_ub[0, i] = 1.0
        A_ub[1, 2 * n + i] = 1.0
        A_ub[2, 4 * n + i] = 1.0

    bounds = []
    for i in range(n):
        lo = min_water_bounds[i] if min_water_bounds else 0.0
        lo = min(lo, crop_caps_water[i])
        bounds.append((max(0.0, lo), crop_caps_water[i]))
    for i in range(n):
        bounds.append((0.0, effective_water_needs[i]))
    for i in range(n):
        bounds.append((0.0, effective_fert_needs[i]))
    for i in range(n):
        bounds.append((0.0, effective_fert_needs[i]))
    for i in range(n):
        bounds.append((0.0, effective_budget_needs[i]))
    for i in range(n):
        bounds.append((0.0, effective_budget_needs[i]))

    res = linprog(c_obj, A_ub=A_ub, b_ub=b_ub, A_eq=A_eq, b_eq=b_eq, bounds=bounds, method="highs")
    if not res.success:
        raise RuntimeError(f"Optimization solver failed: {res.message}")

    x = res.x
    opt_w = _enforce_capacity_after_rounding([x[i] for i in range(n)], avail_water)
    opt_f = _enforce_capacity_after_rounding([x[2 * n + i] for i in range(n)], avail_fert)
    opt_b = _enforce_capacity_after_rounding([x[4 * n + i] for i in range(n)], avail_budget)

    unmet_w = [_clean_num(max(0.0, effective_water_needs[i] - opt_w[i])) for i in range(n)]
    unmet_f = [_clean_num(max(0.0, effective_fert_needs[i] - opt_f[i])) for i in range(n)]
    unmet_b = [_clean_num(max(0.0, effective_budget_needs[i] - opt_b[i])) for i in range(n)]

    return opt_w, unmet_w, opt_f, unmet_f, opt_b, unmet_b


def _compute_tradeoff_analyses(
    crops: List[Dict[str, Any]],
    effective_water_needs: List[float],
    effective_fert_needs: List[float],
    effective_budget_needs: List[float],
    crop_caps_water: List[float],
    water_weights: List[float],
    fert_weights: List[float],
    budget_weights: List[float],
    avail_water: float,
    avail_fert: float,
    avail_budget: float,
    base_opt_w: List[float],
) -> List[Dict[str, Any]]:
    """
    Computes genuine LP counterfactual trade-offs: if the farmer shifts an additional
    increment of water to the lowest-satisfied crop that still has unmet water,
    re-solves the LP and reports exact numerical changes in allocations and satisfaction.
    """
    n = len(crops)
    if n < 2 or avail_water <= 0:
        return []

    unmet_indices = [
        i for i in range(n) if (crop_caps_water[i] - base_opt_w[i]) > 100.0
    ]
    if not unmet_indices:
        return []

    # Pick the crop with the largest remaining unmet water need
    target_idx = max(unmet_indices, key=lambda i: crop_caps_water[i] - base_opt_w[i])
    target_gap = crop_caps_water[target_idx] - base_opt_w[target_idx]
    other_alloc = sum(base_opt_w[i] for i in range(n) if i != target_idx)
    if other_alloc < 1000.0:
        return []

    shift_amount = round(min(20000.0, target_gap, other_alloc), -2)
    if shift_amount < 1000.0:
        shift_amount = round(min(target_gap, other_alloc), 2)
    if shift_amount <= 0:
        return []

    min_bounds = [0.0] * n
    min_bounds[target_idx] = min(crop_caps_water[target_idx], base_opt_w[target_idx] + shift_amount)

    try:
        alt_w, alt_uw, _, _, _, _ = _solve_lp_core(
            effective_water_needs=effective_water_needs,
            effective_fert_needs=effective_fert_needs,
            effective_budget_needs=effective_budget_needs,
            crop_caps_water=crop_caps_water,
            water_weights=water_weights,
            fert_weights=fert_weights,
            budget_weights=budget_weights,
            avail_water=avail_water,
            avail_fert=avail_fert,
            avail_budget=avail_budget,
            min_water_bounds=min_bounds,
        )
    except RuntimeError:
        return []

    impacts = []
    for i in range(n):
        delta = round(alt_w[i] - base_opt_w[i], 2)
        if abs(delta) < 1.0:
            continue
        req = effective_water_needs[i]
        before_pct = round((base_opt_w[i] / req * 100.0) if req > 0 else 100.0, 1)
        after_pct = round((alt_w[i] / req * 100.0) if req > 0 else 100.0, 1)
        impacts.append({
            "crop_name": crops[i]["crop_name"],
            "before_water_liters": base_opt_w[i],
            "after_water_liters": alt_w[i],
            "delta_water_liters": delta,
            "before_satisfaction_pct": before_pct,
            "after_satisfaction_pct": after_pct,
            "after_unmet_water_liters": alt_uw[i],
        })

    if len(impacts) < 2:
        return []

    target_name = crops[target_idx]["crop_name"]
    reduced_names = [imp["crop_name"] for imp in impacts if imp["delta_water_liters"] < 0]
    summary = (
        f"If you allocate {shift_amount:,.0f} additional litres to {target_name}, "
        f"approximately {shift_amount:,.0f} fewer litres remain for {', '.join(reduced_names)}. "
        "The resulting unmet water needs and satisfaction percentages computed by the LP solver are shown below. "
        "(Note: No yield-loss percentage is assumed because yield response depends on local soil and cultivar data.)"
    )
    return [
        {
            "target_crop": target_name,
            "shift_water_liters": shift_amount,
            "summary": summary,
            "impacts": impacts,
        }
    ]


def _crop_satisfaction_avg(w_req: float, w_sat: float, f_req: float, f_sat: float, b_req: float, b_sat: float) -> float:
    parts = []
    if w_req > 0:
        parts.append(w_sat)
    if f_req > 0:
        parts.append(f_sat)
    if b_req > 0:
        parts.append(b_sat)
    return round(sum(parts) / len(parts), 1) if parts else 100.0


def run_agribalance_optimization(
    total_available_water_liters: float,
    total_budget_inr: float,
    weather_scenario: str,
    expected_rainfall_mm: Optional[float],
    irrigation_availability: str,
    crops: List[Dict[str, Any]],
    linked_scan_info: Optional[Dict[str, Any]] = None,
    total_available_fertilizer_kg: Optional[float] = None,
    total_available_land_acres: Optional[float] = None,
) -> Dict[str, Any]:
    """
    Solves multi-crop water, fertilizer, and budget allocation using Linear Programming (SciPy HiGHS).
    Strictly guarantees:
      - sum(allocated_water)      <= total_available_water_liters
      - sum(allocated_fertilizer) <= total_available_fertilizer_kg
      - sum(allocated_budget)     <= total_budget_inr
      - all allocations           >= 0 and <= crop effective requirement
    Integrates Crop-to-Resource Intelligence Loop signals from CropSense AI.
    """
    if not crops:
        raise ValueError("At least one crop is required for resource optimization.")

    avail_water = max(0.0, float(total_available_water_liters))
    avail_budget = max(0.0, float(total_budget_inr))
    norm_weather = normalize_weather_scenario(weather_scenario)
    rain_mm = float(expected_rainfall_mm) if expected_rainfall_mm is not None else DEFAULT_RAINFALL_MM.get(norm_weather, 5.0)
    rain_mm = max(0.0, rain_mm)

    raw_fert_total = sum(max(0.0, float(c.get("fertilizer_requirement_kg", 0.0) or 0.0)) for c in crops)
    # Backward compatibility: if caller omits total_available_fertilizer_kg, default to full requirement sum
    if total_available_fertilizer_kg is None:
        avail_fert = raw_fert_total
    else:
        avail_fert = max(0.0, float(total_available_fertilizer_kg))

    weather_mult = WEATHER_MULTIPLIER.get(norm_weather, 1.0)
    rain_offset_cap_share = MAX_RAINFALL_OFFSET_SHARE.get(norm_weather, 0.45)
    # Effective rainfall contribution: ~4046.86 m2/acre * 1 mm = 4046.86 L * 0.65 capture efficiency = ~2630 L/acre/mm
    rainfall_capture_per_acre = rain_mm * 2630.0

    irrig_lower = (irrigation_availability or "").lower()
    if "drip" in irrig_lower:
        irrigation_efficiency = 0.92
    elif "limited" in irrig_lower or "rainfed" in irrig_lower:
        irrigation_efficiency = 0.78
    else:
        irrigation_efficiency = 0.85

    max_area = max(0.1, max(float(c["area_acres"]) for c in crops))
    total_land_allocated = round(sum(max(0.0, float(c["area_acres"])) for c in crops), 2)
    land_available = float(total_available_land_acres) if total_available_land_acres is not None else total_land_allocated
    land_util_pct = round((total_land_allocated / land_available * 100.0) if land_available > 0 else 0.0, 1)
    land_warning = None
    if total_available_land_acres is not None and total_land_allocated > float(total_available_land_acres) + 1e-3:
        land_warning = (
            f"Total crop area ({total_land_allocated:.1f} acres) exceeds available farm land "
            f"({float(total_available_land_acres):.1f} acres) by {total_land_allocated - float(total_available_land_acres):.1f} acres. "
            "Reduce plot areas before planting."
        )

    effective_water_needs: List[float] = []
    effective_fert_needs: List[float] = []
    effective_budget_needs: List[float] = []
    water_weights: List[float] = []
    fert_weights: List[float] = []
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
        raw_fert = max(0.0, float(c.get("fertilizer_requirement_kg", 0.0) or 0.0))
        raw_budget = max(0.0, float(c["budget_requirement_inr"]))
        stage = c.get("growth_stage", "Vegetative")
        prio = int(c.get("priority", 2))
        prio = max(1, min(3, prio))

        weather_adj_water = raw_water * weather_mult
        raw_rain_offset = area * rainfall_capture_per_acre
        # Cap rainfall credit within a single planning cycle so soil drainage limits are respected
        capped_rain_offset = min(raw_rain_offset, weather_adj_water * rain_offset_cap_share)
        adj_water = max(0.0, weather_adj_water - capped_rain_offset)
        adj_fert = raw_fert
        adj_budget = raw_budget

        # Area factor smoothly scales between 0.90 and 1.10 so area matters without starving smaller critical crops
        area_factor = 0.90 + 0.20 * (area / max_area)
        is_sensitive = stage in SENSITIVE_STAGES
        drought_boost = 1.25 if (norm_weather in ("Drought", "Hot & Dry") and is_sensitive) else 1.0

        p_weight = PRIORITY_WEIGHT.get(prio, 1.0)
        s_weight = STAGE_WEIGHT.get(stage, 1.0)

        w_weight = p_weight * s_weight * area_factor * drought_boost
        f_weight = p_weight * (1.20 if is_sensitive else 1.0) * area_factor
        b_weight = p_weight * (1.10 if is_sensitive else 1.0) * area_factor

        water_cap = adj_water

        # Crop-to-Resource Intelligence Loop Adjustment (from CropSense AI)
        issue_cat = c.get("health_category") or (linked_cat if name.lower() == linked_crop else "")
        issue_name = c.get("health_issue") or (linked_cause if name.lower() == linked_crop else "")

        if issue_cat == "Weather Stress":
            w_weight *= 1.35
            b_weight *= 1.15
            adj_water *= 1.08
            water_cap = adj_water
            intelligence_notes.append(
                f"{name}: Heat/moisture stress signal raised irrigation protection priority (+35%) while respecting other crops."
            )
        elif issue_cat == "Plant Disease":
            water_cap = adj_water * 0.85
            adj_water = water_cap
            b_weight *= 1.30
            intelligence_notes.append(
                f"{name}: Possible {issue_name or 'disease'} detected — water capped at 85% to prevent fungal spread; saved water redirected to other crops and care budget prioritized."
            )
        elif issue_cat == "Nutrient Deficiency":
            water_cap = adj_water * 0.92
            adj_water = water_cap
            f_weight *= 1.30
            b_weight *= 1.35
            intelligence_notes.append(
                f"{name}: Possible nutrient deficiency — irrigation moderated (92% cap) to prevent nutrient leaching; fertilizer & soil-nutrition budget weights increased."
            )

        effective_water_needs.append(round(adj_water, 2))
        effective_fert_needs.append(round(adj_fert, 2))
        effective_budget_needs.append(round(adj_budget, 2))
        water_weights.append(round(w_weight, 4))
        fert_weights.append(round(f_weight, 4))
        budget_weights.append(round(b_weight, 4))
        crop_caps_water.append(round(water_cap, 2))

    opt_water, unmet_water, opt_fert, unmet_fert, opt_budget, unmet_budget = _solve_lp_core(
        effective_water_needs=effective_water_needs,
        effective_fert_needs=effective_fert_needs,
        effective_budget_needs=effective_budget_needs,
        crop_caps_water=crop_caps_water,
        water_weights=water_weights,
        fert_weights=fert_weights,
        budget_weights=budget_weights,
        avail_water=avail_water,
        avail_fert=avail_fert,
        avail_budget=avail_budget,
    )

    total_area = sum(max(0.0, float(c["area_acres"])) for c in crops)
    n = len(crops)

    allocations = []
    fixed_vs_smart = []

    for i, c in enumerate(crops):
        area = float(c["area_acres"])
        area_share = area / total_area if total_area > 0 else 1.0 / n
        # Naive area-proportional baseline (ignores growth stage, priority, and crop health)
        fix_w = round(min(effective_water_needs[i], avail_water * area_share), 2)
        fix_f = round(min(effective_fert_needs[i], avail_fert * area_share), 2)
        fix_b = round(min(effective_budget_needs[i], avail_budget * area_share), 2)

        fix_unmet_w = round(max(0.0, effective_water_needs[i] - fix_w), 2)
        fix_unmet_f = round(max(0.0, effective_fert_needs[i] - fix_f), 2)
        fix_unmet_b = round(max(0.0, effective_budget_needs[i] - fix_b), 2)

        w_sat_pct = round((opt_water[i] / effective_water_needs[i] * 100.0) if effective_water_needs[i] > 0 else 100.0, 1)
        f_sat_pct = round((opt_fert[i] / effective_fert_needs[i] * 100.0) if effective_fert_needs[i] > 0 else 100.0, 1)
        b_sat_pct = round((opt_budget[i] / effective_budget_needs[i] * 100.0) if effective_budget_needs[i] > 0 else 100.0, 1)
        overall_sat_pct = _crop_satisfaction_avg(
            effective_water_needs[i], w_sat_pct,
            effective_fert_needs[i], f_sat_pct,
            effective_budget_needs[i], b_sat_pct,
        )

        stage = c.get("growth_stage", "Vegetative")
        prio = max(1, min(3, int(c.get("priority", 2))))
        prio_label = PRIORITY_LABEL.get(prio, "Medium")
        reason = _build_crop_decision_reason(
            crop_name=c["crop_name"],
            stage=stage,
            prio_label=prio_label,
            w_sat=w_sat_pct,
            f_sat=f_sat_pct,
            b_sat=b_sat_pct,
            w_req=effective_water_needs[i],
            f_req=effective_fert_needs[i],
            b_req=effective_budget_needs[i],
            weather=norm_weather,
            weight=water_weights[i],
        )

        allocations.append({
            "crop_name": c["crop_name"],
            "area_acres": area,
            "growth_stage": stage,
            "priority": prio,
            "priority_label": prio_label,
            "crop_weight": round(water_weights[i], 2),
            "raw_water_requirement_liters": round(float(c["water_requirement_liters"]), 2),
            "effective_water_requirement_liters": effective_water_needs[i],
            "optimised_water_liters": opt_water[i],
            "unmet_water_liters": unmet_water[i],
            "water_satisfaction_pct": w_sat_pct,
            "required_fertilizer_kg": effective_fert_needs[i],
            "allocated_fertilizer_kg": opt_fert[i],
            "unmet_fertilizer_kg": unmet_fert[i],
            "fertilizer_satisfaction_pct": f_sat_pct,
            "budget_requirement_inr": effective_budget_needs[i],
            "optimised_budget_inr": opt_budget[i],
            "unmet_budget_inr": unmet_budget[i],
            "budget_satisfaction_pct": b_sat_pct,
            "overall_satisfaction_pct": overall_sat_pct,
            "decision_reason": reason,
            "health_issue": c.get("health_issue") or (linked_cause if c["crop_name"].lower() == linked_crop else None),
            "irrigation_efficiency": irrigation_efficiency,
        })

        fixed_vs_smart.append({
            "crop_name": c["crop_name"],
            "fixed_water_liters": fix_w,
            "optimised_water_liters": opt_water[i],
            "fixed_unmet_water_liters": fix_unmet_w,
            "optimised_unmet_water_liters": unmet_water[i],
            "fixed_fertilizer_kg": fix_f,
            "optimised_fertilizer_kg": opt_fert[i],
            "fixed_unmet_fertilizer_kg": fix_unmet_f,
            "optimised_unmet_fertilizer_kg": unmet_fert[i],
            "fixed_budget_inr": fix_b,
            "optimised_budget_inr": opt_budget[i],
            "fixed_unmet_budget_inr": fix_unmet_b,
            "optimised_unmet_budget_inr": unmet_budget[i],
        })

    total_w_used = round(sum(opt_water), 2)
    total_f_used = round(sum(opt_fert), 2)
    total_b_used = round(sum(opt_budget), 2)
    total_unmet_w = round(sum(unmet_water), 2)
    total_unmet_f = round(sum(unmet_fert), 2)
    total_unmet_b = round(sum(unmet_budget), 2)
    remaining_w = round(max(0.0, avail_water - total_w_used), 2)
    remaining_f = round(max(0.0, avail_fert - total_f_used), 2)
    remaining_b = round(max(0.0, avail_budget - total_b_used), 2)

    w_util_pct = round((total_w_used / avail_water * 100.0) if avail_water > 0 else 0.0, 1)
    f_util_pct = round((total_f_used / avail_fert * 100.0) if avail_fert > 0 else 0.0, 1)
    b_util_pct = round((total_b_used / avail_budget * 100.0) if avail_budget > 0 else 0.0, 1)

    total_w_req = sum(effective_water_needs)
    total_f_req = sum(effective_fert_needs)
    total_b_req = sum(effective_budget_needs)
    overall_w_sat = round((total_w_used / total_w_req * 100.0) if total_w_req > 0 else 100.0, 1)
    overall_f_sat = round((total_f_used / total_f_req * 100.0) if total_f_req > 0 else 100.0, 1)
    overall_b_sat = round((total_b_used / total_b_req * 100.0) if total_b_req > 0 else 100.0, 1)
    overall_farm_sat = _crop_satisfaction_avg(total_w_req, overall_w_sat, total_f_req, overall_f_sat, total_b_req, overall_b_sat)

    fixed_total_w_used = round(sum(r["fixed_water_liters"] for r in fixed_vs_smart), 2)
    fixed_total_f_used = round(sum(r["fixed_fertilizer_kg"] for r in fixed_vs_smart), 2)
    fixed_total_b_used = round(sum(r["fixed_budget_inr"] for r in fixed_vs_smart), 2)
    fixed_total_unmet_w = round(sum(r["fixed_unmet_water_liters"] for r in fixed_vs_smart), 2)
    fixed_total_unmet_f = round(sum(r["fixed_unmet_fertilizer_kg"] for r in fixed_vs_smart), 2)
    fixed_total_unmet_b = round(sum(r["fixed_unmet_budget_inr"] for r in fixed_vs_smart), 2)

    explanations = _generate_explanations(
        allocations=allocations,
        fixed_vs_smart=fixed_vs_smart,
        weather_scenario=norm_weather,
        expected_rainfall_mm=rain_mm,
        total_w_used=total_w_used,
        remaining_w=remaining_w,
        total_f_used=total_f_used,
        remaining_f=remaining_f,
        total_b_used=total_b_used,
        remaining_b=remaining_b,
        total_unmet_w=total_unmet_w,
        total_unmet_f=total_unmet_f,
        total_unmet_b=total_unmet_b,
    )

    tradeoffs = _compute_tradeoff_analyses(
        crops=crops,
        effective_water_needs=effective_water_needs,
        effective_fert_needs=effective_fert_needs,
        effective_budget_needs=effective_budget_needs,
        crop_caps_water=crop_caps_water,
        water_weights=water_weights,
        fert_weights=fert_weights,
        budget_weights=budget_weights,
        avail_water=avail_water,
        avail_fert=avail_fert,
        avail_budget=avail_budget,
        base_opt_w=opt_water,
    )

    model_assumptions = [
        f"Weather ET₀ multiplier applied: {norm_weather} = {weather_mult:.2f}× baseline water demand (Drought raises evapotranspiration to 1.25×; Heavy Rainfall reduces irrigation need to 0.75×).",
        f"Effective rainfall capture: {rain_mm:.1f} mm expected rain × 2,630 L/acre/mm (65% of gross 4,047 L/acre/mm), capped at {int(rain_offset_cap_share * 100)}% of adjusted cycle demand for drainage realism.",
        "Crop priority weights: High = 1.50, Medium = 1.10, Low = 0.85. Sensitive stages (Flowering, Grain Filling, Pod Filling, Silking) receive higher weights (1.35–1.40) and an extra 1.25× boost under Drought.",
        "Area factor scales smoothly (0.90–1.10×) by relative plot size so larger fields carry weight without starving smaller critical plots.",
        "Strict SciPy HiGHS LP capacity constraints guarantee total allocated water, fertilizer, and budget never exceed available limits, and allocations remain non-negative.",
        "No yield-loss percentage is invented: CropShield reports exact water, fertilizer, and budget satisfaction percentages and LP counterfactual trade-offs.",
    ]

    loop_summary = " ".join(intelligence_notes) if intelligence_notes else (
        "No active crop health stress override applied; water, fertilizer, and budget were optimised jointly using growth stage, priority, area, weather, and rainfall."
    )
    if linked_uncertain and linked_scan_info:
        loop_summary += " Note: Linked CropSense scan was flagged as uncertain; consider expert verification before final field changes."

    return {
        "solver_status": "Optimal (SciPy HiGHS Linear Programming)",
        "weather_scenario": norm_weather,
        "expected_rainfall_mm": rain_mm,
        "irrigation_availability": irrigation_availability,
        "total_water_available": round(avail_water, 2),
        "total_water_used": total_w_used,
        "remaining_water_liters": remaining_w,
        "water_utilization_pct": w_util_pct,
        "total_fertilizer_available": round(avail_fert, 2),
        "total_fertilizer_used": total_f_used,
        "remaining_fertilizer_kg": remaining_f,
        "fertilizer_utilization_pct": f_util_pct,
        "total_budget_available": round(avail_budget, 2),
        "total_budget_used": total_b_used,
        "remaining_budget_inr": remaining_b,
        "budget_utilization_pct": b_util_pct,
        "total_land_available_acres": round(land_available, 2),
        "total_land_allocated_acres": total_land_allocated,
        "land_utilization_pct": land_util_pct,
        "land_warning": land_warning,
        "unmet_water_total": total_unmet_w,
        "unmet_fertilizer_total": total_unmet_f,
        "unmet_budget_total": total_unmet_b,
        "overall_farm_satisfaction_pct": overall_farm_sat,
        "fixed_totals": {
            "water_used": fixed_total_w_used,
            "fertilizer_used": fixed_total_f_used,
            "budget_used": fixed_total_b_used,
            "unmet_water": fixed_total_unmet_w,
            "unmet_fertilizer": fixed_total_unmet_f,
            "unmet_budget": fixed_total_unmet_b,
        },
        "allocations": allocations,
        "fixed_vs_smart": fixed_vs_smart,
        "explanations": explanations,
        "tradeoff_analyses": tradeoffs,
        "model_assumptions": model_assumptions,
        "intelligence_loop_summary": loop_summary,
    }


def _build_crop_decision_reason(
    crop_name: str,
    stage: str,
    prio_label: str,
    w_sat: float,
    f_sat: float,
    b_sat: float,
    w_req: float,
    f_req: float,
    b_req: float,
    weather: str,
    weight: float,
) -> str:
    sensitive_txt = "a sensitive growth stage" if stage in SENSITIVE_STAGES else "a less water-sensitive stage"
    parts = []
    if w_req > 0:
        if w_sat >= 99.5:
            parts.append(f"received 100% of its water requirement due to {prio_label} priority and {stage} ({sensitive_txt})")
        elif w_sat >= 50:
            parts.append(f"received {w_sat:.1f}% of its water requirement (LP weight {weight:.2f}) because water supply is constrained under {weather} conditions")
        else:
            parts.append(f"received only {w_sat:.1f}% of its water requirement because higher-priority sensitive crops claimed scarce water first")
    if f_req > 0:
        parts.append(f"{f_sat:.1f}% of fertilizer need")
    if b_req > 0:
        parts.append(f"{b_sat:.1f}% of budget need")
    if not parts:
        return f"{crop_name} has no positive resource requirement entered."
    if len(parts) == 1:
        return f"{crop_name} {parts[0]}."
    return f"{crop_name} {parts[0]}, along with " + " and ".join(parts[1:]) + "."


def _generate_explanations(
    allocations: List[Dict[str, Any]],
    fixed_vs_smart: List[Dict[str, Any]],
    weather_scenario: str,
    expected_rainfall_mm: float,
    total_w_used: float,
    remaining_w: float,
    total_f_used: float,
    remaining_f: float,
    total_b_used: float,
    remaining_b: float,
    total_unmet_w: float,
    total_unmet_f: float,
    total_unmet_b: float,
) -> List[str]:
    notes: List[str] = []
    if weather_scenario in ("Drought", "Hot & Dry"):
        notes.append(
            f"Due to {weather_scenario.lower()} weather ({expected_rainfall_mm:.1f} mm expected rain), "
            "evapotranspiration pressure increased and the LP optimiser shifted scarce water toward High-priority crops in sensitive growth stages."
        )
    elif weather_scenario == "Heavy Rainfall":
        notes.append(
            f"Under Heavy Rainfall conditions ({expected_rainfall_mm:.1f} mm expected rain), "
            "natural rainfall offset part of each crop's water requirement to prevent waterlogging and nutrient leaching."
        )
    else:
        notes.append(
            f"Under {weather_scenario} conditions with {expected_rainfall_mm:.1f} mm expected rainfall, "
            "standard crop requirements and natural rainfall capture were applied before allocating irrigation water."
        )

    for a in allocations:
        notes.append(a["decision_reason"])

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
        notes.append(f"Compared to a naive land-area split, Smart LP redirected extra water to: {', '.join(boosted)}.")
    if trimmed:
        notes.append(f"Plots receiving less water than a fixed area split so higher-weight crops are protected: {', '.join(trimmed)}.")

    notes.append(
        f"Total allocated: {total_w_used:,.0f} L water (reserve: {remaining_w:,.0f} L), "
        f"{total_f_used:,.1f} kg fertilizer (reserve: {remaining_f:,.1f} kg), "
        f"₹{total_b_used:,.0f} budget (reserve: ₹{remaining_b:,.0f})."
    )

    unmet_crops = [
        a["crop_name"]
        for a in allocations
        if a["unmet_water_liters"] > 100 or a["unmet_fertilizer_kg"] > 1 or a["unmet_budget_inr"] > 50
    ]
    if unmet_crops:
        notes.append(
            f"Unmet needs remain for {', '.join(unmet_crops)} "
            f"(Total unmet: {total_unmet_w:,.0f} L water, {total_unmet_f:,.1f} kg fertilizer, ₹{total_unmet_b:,.0f} budget)."
        )
    else:
        notes.append("All crop water, fertilizer, and budget requirements are 100% satisfied within available farm limits.")
    return notes


def get_scenario_demo_presets() -> Dict[str, Any]:
    """Canonical two-scenario comparison presets (Normal+High Budget vs Drought+Low Budget)."""
    shared_crops = [
        {
            "crop_name": "Wheat",
            "area_acres": 3.0,
            "water_requirement_liters": 125000.0,
            "fertilizer_requirement_kg": 160.0,
            "budget_requirement_inr": 18000.0,
            "growth_stage": "Grain Filling",
            "soil_type": "Black Cotton Soil (Vertisol)",
            "priority": 1,
        },
        {
            "crop_name": "Rice",
            "area_acres": 2.0,
            "water_requirement_liters": 175000.0,
            "fertilizer_requirement_kg": 180.0,
            "budget_requirement_inr": 22000.0,
            "growth_stage": "Flowering",
            "soil_type": "Black Cotton Soil (Vertisol)",
            "priority": 2,
        },
        {
            "crop_name": "Soybean",
            "area_acres": 2.5,
            "water_requirement_liters": 95000.0,
            "fertilizer_requirement_kg": 100.0,
            "budget_requirement_inr": 15000.0,
            "growth_stage": "Pod Filling",
            "soil_type": "Black Cotton Soil (Vertisol)",
            "priority": 1,
        },
    ]

    return {
        "title": "Scenario 1 (Normal + High Budget) vs Scenario 2 (Drought + Low Budget)",
        "total_available_land_acres": 8.0,
        "crops": shared_crops,
        "scenario_a": {
            "scenario_name": "Scenario 1: Normal Weather + High Budget",
            "total_available_water_liters": 380000.0,
            "total_available_fertilizer_kg": 500.0,
            "total_budget_inr": 60000.0,
            "total_available_land_acres": 8.0,
            "weather_scenario": "Normal",
            "expected_rainfall_mm": 5.0,
            "irrigation_availability": "Canal & Borewell",
            "crops": shared_crops,
        },
        "scenario_b": {
            "scenario_name": "Scenario 2: Drought + Low Budget",
            "total_available_water_liters": 180000.0,
            "total_available_fertilizer_kg": 180.0,
            "total_budget_inr": 25000.0,
            "total_available_land_acres": 8.0,
            "weather_scenario": "Drought",
            "expected_rainfall_mm": 0.0,
            "irrigation_availability": "Limited Borewell",
            "crops": shared_crops,
        },
    }
