from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import Response
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import User, Farm, Crop, CropScan, ResourceInput, AllocationPlan, ScenarioComparison, CropKnowledge
from ..schemas import OptimiseRequest, ScenarioCompareRequest
from ..auth import get_current_user
from ..services.agribalance_service import run_agribalance_optimization
from ..services.pdf_service import generate_allocation_pdf
from ..services.gamification_service import award_points

router = APIRouter(prefix="/api/agribalance", tags=["AgriBalance Optimiser"])


def _serialize_plan(plan: AllocationPlan) -> dict:
    return {
        "id": plan.id,
        "scenario_name": plan.scenario_name,
        "solver_status": plan.solver_status,
        "total_water_available": plan.total_water_available,
        "total_water_used": plan.total_water_used,
        "remaining_water_liters": round(max(0.0, plan.total_water_available - plan.total_water_used), 2),
        "total_budget_available": plan.total_budget_available,
        "total_budget_used": plan.total_budget_used,
        "remaining_budget_inr": round(max(0.0, plan.total_budget_available - plan.total_budget_used), 2),
        "unmet_water_total": plan.unmet_water_total,
        "unmet_budget_total": plan.unmet_budget_total,
        "allocations": plan.allocations_json,
        "fixed_vs_smart": plan.fixed_vs_smart_json,
        "explanations": plan.explanations_json,
        "intelligence_loop_summary": plan.intelligence_loop_summary,
        "is_demo": plan.is_demo,
        "created_at": plan.created_at.isoformat() if plan.created_at else None,
    }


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
                "area_acres": 2.5,
                "water_requirement_liters": 120000,
                "budget_requirement_inr": 13500,
                "growth_stage": "Grain Filling",
                "soil_type": farm.soil_type if farm else "Black Cotton Soil (Vertisol)",
                "priority": 1,
            },
            {
                "crop_name": "Soybean",
                "area_acres": 2.0,
                "water_requirement_liters": 85000,
                "budget_requirement_inr": 10500,
                "growth_stage": "Pod Filling",
                "soil_type": farm.soil_type if farm else "Black Cotton Soil (Vertisol)",
                "priority": 1,
            },
        ]

    return {
        "total_available_water_liters": farm.available_water_liters if farm else 220000,
        "total_budget_inr": farm.remaining_budget_inr if farm else 32000,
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
            total_budget_inr=payload.total_budget_inr,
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
        ri = ResourceInput(
            user_id=current_user.id,
            farm_id=farm.id if farm else None,
            total_available_water_liters=payload.total_available_water_liters,
            total_budget_inr=payload.total_budget_inr,
            weather_scenario=payload.weather_scenario,
            expected_rainfall_mm=payload.expected_rainfall_mm,
            irrigation_availability=payload.irrigation_availability,
            crop_inputs_json=crop_dicts,
            linked_scan_id=payload.linked_scan_id,
        )
        db.add(ri)
        db.flush()

        plan = AllocationPlan(
            user_id=current_user.id,
            resource_input_id=ri.id,
            scenario_name=payload.scenario_name,
            solver_status=result["solver_status"],
            total_water_available=result["total_water_available"],
            total_water_used=result["total_water_used"],
            total_budget_available=result["total_budget_available"],
            total_budget_used=result["total_budget_used"],
            unmet_water_total=result["unmet_water_total"],
            unmet_budget_total=result["unmet_budget_total"],
            allocations_json=result["allocations"],
            fixed_vs_smart_json=result["fixed_vs_smart"],
            explanations_json=result["explanations"],
            intelligence_loop_summary=result["intelligence_loop_summary"],
            is_demo=payload.is_demo,
        )
        db.add(plan)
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
    res_a = run_agribalance_optimization(
        total_available_water_liters=payload.scenario_a.total_available_water_liters,
        total_budget_inr=payload.scenario_a.total_budget_inr,
        weather_scenario=payload.scenario_a.weather_scenario,
        expected_rainfall_mm=payload.scenario_a.expected_rainfall_mm,
        irrigation_availability=payload.scenario_a.irrigation_availability,
        crops=[c.model_dump() for c in payload.scenario_a.crops],
    )
    res_b = run_agribalance_optimization(
        total_available_water_liters=payload.scenario_b.total_available_water_liters,
        total_budget_inr=payload.scenario_b.total_budget_inr,
        weather_scenario=payload.scenario_b.weather_scenario,
        expected_rainfall_mm=payload.scenario_b.expected_rainfall_mm,
        irrigation_availability=payload.scenario_b.irrigation_availability,
        crops=[c.model_dump() for c in payload.scenario_b.crops],
    )

    # Save both plans and comparison
    ri_a = ResourceInput(
        user_id=current_user.id,
        total_available_water_liters=payload.scenario_a.total_available_water_liters,
        total_budget_inr=payload.scenario_a.total_budget_inr,
        weather_scenario=payload.scenario_a.weather_scenario,
        expected_rainfall_mm=payload.scenario_a.expected_rainfall_mm,
        irrigation_availability=payload.scenario_a.irrigation_availability,
        crop_inputs_json=[c.model_dump() for c in payload.scenario_a.crops],
    )
    ri_b = ResourceInput(
        user_id=current_user.id,
        total_available_water_liters=payload.scenario_b.total_available_water_liters,
        total_budget_inr=payload.scenario_b.total_budget_inr,
        weather_scenario=payload.scenario_b.weather_scenario,
        expected_rainfall_mm=payload.scenario_b.expected_rainfall_mm,
        irrigation_availability=payload.scenario_b.irrigation_availability,
        crop_inputs_json=[c.model_dump() for c in payload.scenario_b.crops],
    )
    db.add_all([ri_a, ri_b])
    db.flush()

    p_a = AllocationPlan(
        user_id=current_user.id,
        resource_input_id=ri_a.id,
        scenario_name=payload.scenario_a.scenario_name,
        solver_status=res_a["solver_status"],
        total_water_available=res_a["total_water_available"],
        total_water_used=res_a["total_water_used"],
        total_budget_available=res_a["total_budget_available"],
        total_budget_used=res_a["total_budget_used"],
        unmet_water_total=res_a["unmet_water_total"],
        unmet_budget_total=res_a["unmet_budget_total"],
        allocations_json=res_a["allocations"],
        fixed_vs_smart_json=res_a["fixed_vs_smart"],
        explanations_json=res_a["explanations"],
        intelligence_loop_summary=res_a["intelligence_loop_summary"],
    )
    p_b = AllocationPlan(
        user_id=current_user.id,
        resource_input_id=ri_b.id,
        scenario_name=payload.scenario_b.scenario_name,
        solver_status=res_b["solver_status"],
        total_water_available=res_b["total_water_available"],
        total_water_used=res_b["total_water_used"],
        total_budget_available=res_b["total_budget_available"],
        total_budget_used=res_b["total_budget_used"],
        unmet_water_total=res_b["unmet_water_total"],
        unmet_budget_total=res_b["unmet_budget_total"],
        allocations_json=res_b["allocations"],
        fixed_vs_smart_json=res_b["fixed_vs_smart"],
        explanations_json=res_b["explanations"],
        intelligence_loop_summary=res_b["intelligence_loop_summary"],
    )
    db.add_all([p_a, p_b])
    db.flush()

    comp = ScenarioComparison(
        user_id=current_user.id,
        title=payload.title,
        scenario_a_id=p_a.id,
        scenario_b_id=p_b.id,
        comparison_summary_json={
            "water_delta": round(res_a["total_water_used"] - res_b["total_water_used"], 2),
            "unmet_water_delta": round(res_b["unmet_water_total"] - res_a["unmet_water_total"], 2),
            "unmet_budget_delta": round(res_b["unmet_budget_total"] - res_a["unmet_budget_total"], 2),
        },
    )
    db.add(comp)
    db.commit()

    return {
        "comparison_id": comp.id,
        "scenario_a": res_a,
        "scenario_b": res_b,
        "plan_a_id": p_a.id,
        "plan_b_id": p_b.id,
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
