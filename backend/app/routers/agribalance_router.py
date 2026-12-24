from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Farm, Crop, CropScan, ResourceInput, AllocationPlan, ScenarioComparison, CropKnowledge
from ..schemas import OptimiseRequest, ScenarioCompareRequest
from ..auth import get_current_user
from ..services.agribalance_service import run_agribalance_optimization, get_scenario_demo_presets
from ..services.pdf_service import generate_allocation_pdf
from ..services.gamification_service import award_points

router = APIRouter(prefix="/api/agribalance", tags=["AgriBalance Optimiser"])

DEFAULT_FERTILIZER_PER_ACRE = {
    "wheat": 55.0,
    "rice": 90.0,
    "soybean": 40.0,
    "maize": 65.0,
    "mustard": 35.0,
    "gram": 25.0,
}


def _default_fertilizer_for_crop(crop_name: str, area_acres: float) -> float:
    key = (crop_name or "").strip().lower()
    per_acre = 50.0
    for k, v in DEFAULT_FERTILIZER_PER_ACRE.items():
        if k in key:
            per_acre = v
            break
    return round(per_acre * max(0.1, float(area_acres)), 0)


def _serialize_plan(plan: AllocationPlan) -> dict:
    fert_avail = float(getattr(plan, "total_fertilizer_available", 0.0) or 0.0)
    fert_used = float(getattr(plan, "total_fertilizer_used", 0.0) or 0.0)
    unmet_fert = float(getattr(plan, "unmet_fertilizer_total", 0.0) or 0.0)
    return {
        "id": plan.id,
        "scenario_name": plan.scenario_name,
        "solver_status": plan.solver_status,
        "total_water_available": plan.total_water_available,
        "total_water_used": plan.total_water_used,
        "remaining_water_liters": round(max(0.0, plan.total_water_available - plan.total_water_used), 2),
        "total_fertilizer_available": fert_avail,
        "total_fertilizer_used": fert_used,
        "remaining_fertilizer_kg": round(max(0.0, fert_avail - fert_used), 2),
        "total_budget_available": plan.total_budget_available,
        "total_budget_used": plan.total_budget_used,
        "remaining_budget_inr": round(max(0.0, plan.total_budget_available - plan.total_budget_used), 2),
        "unmet_water_total": plan.unmet_water_total,
        "unmet_fertilizer_total": unmet_fert,
        "unmet_budget_total": plan.unmet_budget_total,
        "overall_farm_satisfaction_pct": float(getattr(plan, "overall_satisfaction_pct", 0.0) or 0.0),
        "allocations": plan.allocations_json,
        "fixed_vs_smart": plan.fixed_vs_smart_json,
        "explanations": plan.explanations_json,
        "intelligence_loop_summary": plan.intelligence_loop_summary,
        "is_demo": plan.is_demo,
        "created_at": plan.created_at.isoformat() if plan.created_at else None,
    }


def _persist_plan(db: Session, user_id: int, farm_id: int | None, payload: OptimiseRequest, result: dict) -> AllocationPlan:
    crop_dicts = [c.model_dump() for c in payload.crops]
    ri = ResourceInput(
        user_id=user_id,
        farm_id=farm_id,
        total_available_water_liters=result["total_water_available"],
        total_available_fertilizer_kg=result["total_fertilizer_available"],
        total_budget_inr=result["total_budget_available"],
        total_available_land_acres=payload.total_available_land_acres,
        weather_scenario=result["weather_scenario"],
        expected_rainfall_mm=result["expected_rainfall_mm"],
        irrigation_availability=payload.irrigation_availability,
        crop_inputs_json=crop_dicts,
        linked_scan_id=payload.linked_scan_id,
    )
    db.add(ri)
    db.flush()

    plan = AllocationPlan(
        user_id=user_id,
        resource_input_id=ri.id,
        scenario_name=payload.scenario_name,
        solver_status=result["solver_status"],
        total_water_available=result["total_water_available"],
        total_water_used=result["total_water_used"],
        total_fertilizer_available=result["total_fertilizer_available"],
        total_fertilizer_used=result["total_fertilizer_used"],
        total_budget_available=result["total_budget_available"],
        total_budget_used=result["total_budget_used"],
        unmet_water_total=result["unmet_water_total"],
        unmet_fertilizer_total=result["unmet_fertilizer_total"],
        unmet_budget_total=result["unmet_budget_total"],
        overall_satisfaction_pct=result["overall_farm_satisfaction_pct"],
        allocations_json=result["allocations"],
        fixed_vs_smart_json=result["fixed_vs_smart"],
        explanations_json=result["explanations"],
        intelligence_loop_summary=result["intelligence_loop_summary"],
        is_demo=payload.is_demo,
    )
    db.add(plan)
    db.flush()
    return plan


@router.get("/presets")
def get_demo_presets():
    """Returns canonical Normal+High Budget vs Drought+Low Budget presets for the two-scenario simulator."""
    return get_scenario_demo_presets()


@router.get("/prefill")
def get_prefill_context(
    scan_id: int | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Returns farmer's farm resources, crops, and latest CropSense health signal for the Crop-to-Resource Intelligence Loop."""
    farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
    crops = db.query(Crop).filter(Crop.user_id == current_user.id).all()
    knowledge = db.query(CropKnowledge).all()

    scan = None
    if scan_id:
        scan = db.query(CropScan).filter(CropScan.id == scan_id, CropScan.user_id == current_user.id).first()
    if not scan:
        scan = (
            db.query(CropScan)
            .filter(CropScan.user_id == current_user.id)
            .order_by(CropScan.created_at.desc())
            .first()
        )

    signal = scan.diagnosis.agribalance_signal_json if (scan and scan.diagnosis) else None

    crop_rows = []
    for c in crops:
        health_cat = None
        health_issue = None
        if signal and signal.get("crop_name", "").lower() == c.crop_name.lower():
            health_cat = signal.get("issue_category")
            health_issue = signal.get("detected_issue")
        crop_rows.append({
            "crop_name": c.crop_name,
            "area_acres": c.area_acres,
            "water_requirement_liters": c.water_requirement_liters,
            "fertilizer_requirement_kg": _default_fertilizer_for_crop(c.crop_name, c.area_acres),
            "budget_requirement_inr": c.budget_requirement_inr,
            "growth_stage": c.growth_stage,
            "soil_type": farm.soil_type if farm else "Black Cotton Soil (Vertisol)",
            "priority": c.priority,
            "health_category": health_cat,
            "health_issue": health_issue,
        })

    if not crop_rows:
        crop_rows = [
            {
                "crop_name": "Wheat",
                "area_acres": 3.0,
                "water_requirement_liters": 125000,
                "fertilizer_requirement_kg": 160,
                "budget_requirement_inr": 18000,
                "growth_stage": "Grain Filling",
                "soil_type": farm.soil_type if farm else "Black Cotton Soil (Vertisol)",
                "priority": 1,
            },
            {
                "crop_name": "Rice",
                "area_acres": 2.0,
                "water_requirement_liters": 175000,
                "fertilizer_requirement_kg": 180,
                "budget_requirement_inr": 22000,
                "growth_stage": "Flowering",
                "soil_type": farm.soil_type if farm else "Black Cotton Soil (Vertisol)",
                "priority": 2,
            },
            {
                "crop_name": "Soybean",
                "area_acres": 2.5,
                "water_requirement_liters": 95000,
                "fertilizer_requirement_kg": 100,
                "budget_requirement_inr": 15000,
                "growth_stage": "Pod Filling",
                "soil_type": farm.soil_type if farm else "Black Cotton Soil (Vertisol)",
                "priority": 1,
            },
        ]

    total_land = farm.total_area_acres if farm else round(sum(r["area_acres"] for r in crop_rows), 1)
    est_fert = round(sum(r["fertilizer_requirement_kg"] for r in crop_rows) * 0.85, 0)

    return {
        "total_available_water_liters": farm.available_water_liters if farm else 320000,
        "total_available_fertilizer_kg": max(200.0, est_fert),
        "total_budget_inr": farm.remaining_budget_inr if farm else 42000,
        "total_available_land_acres": total_land,
        "irrigation_availability": farm.irrigation_source if farm else "Canal & Borewell",
        "crops": crop_rows,
        "linked_scan": {
            "id": scan.id,
            "crop_name": scan.crop_name,
            "image_path": scan.image_path,
            "primary_cause": scan.diagnosis.primary_cause,
            "primary_category": scan.diagnosis.primary_category,
            "primary_confidence": scan.diagnosis.primary_confidence,
            "is_uncertain": scan.diagnosis.is_uncertain,
            "agribalance_signal": signal,
        }
        if (scan and scan.diagnosis)
        else None,
        "crop_knowledge": [
            {
                "crop_name": k.crop_name,
                "water_per_acre_liters": k.water_per_acre_liters,
                "budget_per_acre_inr": k.budget_per_acre_inr,
            }
            for k in knowledge
        ],
    }


@router.post("/optimise")
def optimise_resources(
    payload: OptimiseRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.crops:
        raise HTTPException(status_code=400, detail="Please add at least one crop to optimise.")

    linked_scan_info = None
    if payload.linked_scan_id:
        scan = db.query(CropScan).filter(CropScan.id == payload.linked_scan_id).first()
        if scan and scan.diagnosis:
            linked_scan_info = {
                "crop_name": scan.crop_name,
                "issue_category": scan.diagnosis.primary_category,
                "primary_cause": scan.diagnosis.primary_cause,
                "is_uncertain": scan.diagnosis.is_uncertain,
            }

    crop_dicts = [c.model_dump() for c in payload.crops]
    try:
        result = run_agribalance_optimization(
            total_available_water_liters=payload.total_available_water_liters,
            total_available_fertilizer_kg=payload.total_available_fertilizer_kg,
            total_budget_inr=payload.total_budget_inr,
            total_available_land_acres=payload.total_available_land_acres,
            weather_scenario=payload.weather_scenario,
            expected_rainfall_mm=payload.expected_rainfall_mm,
            irrigation_availability=payload.irrigation_availability,
            crops=crop_dicts,
            linked_scan_info=linked_scan_info,
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))

    saved_plan_id = None
    reward_info = None

    if payload.save_plan:
        farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
        plan = _persist_plan(db, current_user.id, farm.id if farm else None, payload, result)
        db.commit()
        db.refresh(plan)
        saved_plan_id = plan.id

        action_type = "intelligence_loop" if payload.linked_scan_id else "agribalance_optimise"
        reward_info = award_points(
            db,
            current_user,
            points=25,
            action_type=action_type,
            description=f"Computed Smart LP plan: {payload.scenario_name}",
        )

    return {
        "plan_id": saved_plan_id,
        "result": result,
        "reward": reward_info,
    }


@router.post("/compare")
def compare_scenarios(
    payload: ScenarioCompareRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.scenario_a.crops or not payload.scenario_b.crops:
        raise HTTPException(status_code=400, detail="Both scenarios must include at least one crop.")

    try:
        res_a = run_agribalance_optimization(
            total_available_water_liters=payload.scenario_a.total_available_water_liters,
            total_available_fertilizer_kg=payload.scenario_a.total_available_fertilizer_kg,
            total_budget_inr=payload.scenario_a.total_budget_inr,
            total_available_land_acres=payload.scenario_a.total_available_land_acres,
            weather_scenario=payload.scenario_a.weather_scenario,
            expected_rainfall_mm=payload.scenario_a.expected_rainfall_mm,
            irrigation_availability=payload.scenario_a.irrigation_availability,
            crops=[c.model_dump() for c in payload.scenario_a.crops],
        )
        res_b = run_agribalance_optimization(
            total_available_water_liters=payload.scenario_b.total_available_water_liters,
            total_available_fertilizer_kg=payload.scenario_b.total_available_fertilizer_kg,
            total_budget_inr=payload.scenario_b.total_budget_inr,
            total_available_land_acres=payload.scenario_b.total_available_land_acres,
            weather_scenario=payload.scenario_b.weather_scenario,
            expected_rainfall_mm=payload.scenario_b.expected_rainfall_mm,
            irrigation_availability=payload.scenario_b.irrigation_availability,
            crops=[c.model_dump() for c in payload.scenario_b.crops],
        )
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"Scenario optimization failed: {exc}")

    summary = {
        "water_delta": round(res_a["total_water_used"] - res_b["total_water_used"], 2),
        "fertilizer_delta": round(res_a["total_fertilizer_used"] - res_b["total_fertilizer_used"], 2),
        "budget_delta": round(res_a["total_budget_used"] - res_b["total_budget_used"], 2),
        "unmet_water_delta": round(res_b["unmet_water_total"] - res_a["unmet_water_total"], 2),
        "unmet_fertilizer_delta": round(res_b["unmet_fertilizer_total"] - res_a["unmet_fertilizer_total"], 2),
        "unmet_budget_delta": round(res_b["unmet_budget_total"] - res_a["unmet_budget_total"], 2),
        "satisfaction_delta": round(res_a["overall_farm_satisfaction_pct"] - res_b["overall_farm_satisfaction_pct"], 1),
    }

    comp_id = None
    plan_a_id = None
    plan_b_id = None

    if payload.save_plans:
        farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
        farm_id = farm.id if farm else None
        p_a = _persist_plan(db, current_user.id, farm_id, payload.scenario_a, res_a)
        p_b = _persist_plan(db, current_user.id, farm_id, payload.scenario_b, res_b)
        comp = ScenarioComparison(
            user_id=current_user.id,
            title=payload.title,
            scenario_a_id=p_a.id,
            scenario_b_id=p_b.id,
            comparison_summary_json=summary,
        )
        db.add(comp)
        db.commit()
        comp_id = comp.id
        plan_a_id = p_a.id
        plan_b_id = p_b.id

    return {
        "comparison_id": comp_id,
        "scenario_a": res_a,
        "scenario_b": res_b,
        "comparison_summary": summary,
        "plan_a_id": plan_a_id,
        "plan_b_id": plan_b_id,
    }


@router.get("/plans")
def list_plans(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    plans = (
        db.query(AllocationPlan)
        .filter(AllocationPlan.user_id == current_user.id)
        .order_by(AllocationPlan.created_at.desc())
        .all()
    )
    return {"plans": [_serialize_plan(p) for p in plans]}


@router.get("/plans/{plan_id}/pdf")
def download_plan_pdf(
    plan_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    plan = db.query(AllocationPlan).filter(AllocationPlan.id == plan_id, AllocationPlan.user_id == current_user.id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Allocation plan not found.")
    farm = db.query(Farm).filter(Farm.user_id == current_user.id).first()
    location = f"{farm.village}, {farm.district}, {farm.state}" if farm else f"{current_user.district}, {current_user.state}"
    pdf_bytes = generate_allocation_pdf(_serialize_plan(plan), current_user.full_name, location)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="cropshield_plan_{plan.id}.pdf"'},
    )
