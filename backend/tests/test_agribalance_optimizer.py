from fastapi.testclient import TestClient
from app.main import app
from app.services.agribalance_service import (
    run_agribalance_optimization,
    get_scenario_demo_presets,
)


def _sample_crops():
    return [
        {
            "crop_name": "Wheat",
            "area_acres": 3.0,
            "water_requirement_liters": 125000.0,
            "fertilizer_requirement_kg": 160.0,
            "budget_requirement_inr": 18000.0,
            "growth_stage": "Grain Filling",
            "priority": 1,
        },
        {
            "crop_name": "Rice",
            "area_acres": 2.0,
            "water_requirement_liters": 175000.0,
            "fertilizer_requirement_kg": 180.0,
            "budget_requirement_inr": 22000.0,
            "growth_stage": "Flowering",
            "priority": 2,
        },
        {
            "crop_name": "Soybean",
            "area_acres": 2.5,
            "water_requirement_liters": 95000.0,
            "fertilizer_requirement_kg": 100.0,
            "budget_requirement_inr": 15000.0,
            "growth_stage": "Pod Filling",
            "priority": 1,
        },
    ]


def _assert_feasible(res: dict, max_w: float, max_f: float, max_b: float):
    assert res["total_water_used"] <= max_w + 1e-6
    assert res["total_fertilizer_used"] <= max_f + 1e-6
    assert res["total_budget_used"] <= max_b + 1e-6
    assert res["remaining_water_liters"] >= 0
    assert res["remaining_fertilizer_kg"] >= 0
    assert res["remaining_budget_inr"] >= 0

    sum_w = sum(a["optimised_water_liters"] for a in res["allocations"])
    sum_f = sum(a["allocated_fertilizer_kg"] for a in res["allocations"])
    sum_b = sum(a["optimised_budget_inr"] for a in res["allocations"])
    assert sum_w <= max_w + 1e-6
    assert sum_f <= max_f + 1e-6
    assert sum_b <= max_b + 1e-6

    for a in res["allocations"]:
        assert a["optimised_water_liters"] >= 0
        assert a["allocated_fertilizer_kg"] >= 0
        assert a["optimised_budget_inr"] >= 0
        assert a["optimised_water_liters"] <= a["effective_water_requirement_liters"] + 0.01
        assert a["allocated_fertilizer_kg"] <= a["required_fertilizer_kg"] + 0.01
        assert a["optimised_budget_inr"] <= a["budget_requirement_inr"] + 0.01
        assert abs(
            (a["optimised_water_liters"] + a["unmet_water_liters"])
            - a["effective_water_requirement_liters"]
        ) < 0.05
        assert abs(
            (a["allocated_fertilizer_kg"] + a["unmet_fertilizer_kg"])
            - a["required_fertilizer_kg"]
        ) < 0.05
        assert abs(
            (a["optimised_budget_inr"] + a["unmet_budget_inr"])
            - a["budget_requirement_inr"]
        ) < 0.05


def test_sufficient_resources_full_satisfaction():
    crops = _sample_crops()
    res = run_agribalance_optimization(
        total_available_water_liters=500000,
        total_available_fertilizer_kg=600,
        total_budget_inr=80000,
        total_available_land_acres=10.0,
        weather_scenario="Normal",
        expected_rainfall_mm=5.0,
        irrigation_availability="Canal & Borewell",
        crops=crops,
    )
    _assert_feasible(res, 500000, 600, 80000)
    assert res["unmet_water_total"] == 0
    assert res["unmet_fertilizer_total"] == 0
    assert res["unmet_budget_total"] == 0
    assert res["overall_farm_satisfaction_pct"] == 100.0
    assert res["land_warning"] is None
    assert len(res["model_assumptions"]) >= 4


def test_insufficient_resources_strict_constraints_and_priority():
    crops = _sample_crops()
    res = run_agribalance_optimization(
        total_available_water_liters=180000,
        total_available_fertilizer_kg=180,
        total_budget_inr=25000,
        total_available_land_acres=6.0,  # less than 7.5 acres to test warning
        weather_scenario="Drought",
        expected_rainfall_mm=0.0,
        irrigation_availability="Limited Borewell",
        crops=crops,
    )
    _assert_feasible(res, 180000, 180, 25000)
    assert res["unmet_water_total"] > 0
    assert res["unmet_fertilizer_total"] > 0
    assert res["unmet_budget_total"] > 0
    assert res["land_warning"] is not None

    by_name = {a["crop_name"]: a for a in res["allocations"]}
    # High priority Wheat (Grain Filling) must get prioritized over Medium priority Rice
    assert by_name["Wheat"]["water_satisfaction_pct"] > by_name["Rice"]["water_satisfaction_pct"]
    assert by_name["Wheat"]["fertilizer_satisfaction_pct"] >= by_name["Rice"]["fertilizer_satisfaction_pct"]
    assert by_name["Wheat"]["budget_satisfaction_pct"] >= by_name["Rice"]["budget_satisfaction_pct"]

    # Counterfactual trade-off analysis must be generated and balance cleanly
    assert len(res["tradeoff_analyses"]) == 1
    ta = res["tradeoff_analyses"][0]
    net_shift = sum(imp["delta_water_liters"] for imp in ta["impacts"])
    assert abs(net_shift) < 1.0


def test_weather_scenarios_affect_water_demand_logically():
    crops = _sample_crops()
    drought = run_agribalance_optimization(
        600000, 60000, "Drought", None, "Canal & Borewell", crops, total_available_fertilizer_kg=500
    )
    normal = run_agribalance_optimization(
        600000, 60000, "Normal", None, "Canal & Borewell", crops, total_available_fertilizer_kg=500
    )
    heavy = run_agribalance_optimization(
        600000, 60000, "Heavy Rainfall", None, "Canal & Borewell", crops, total_available_fertilizer_kg=500
    )
    assert drought["total_water_used"] > normal["total_water_used"] > heavy["total_water_used"]


def test_zero_resources_edge_case():
    crops = _sample_crops()
    res = run_agribalance_optimization(
        total_available_water_liters=0,
        total_available_fertilizer_kg=0,
        total_budget_inr=0,
        weather_scenario="Drought",
        expected_rainfall_mm=0,
        irrigation_availability="Rainfed",
        crops=crops,
    )
    _assert_feasible(res, 0, 0, 0)
    assert res["total_water_used"] == 0
    assert res["total_fertilizer_used"] == 0
    assert res["total_budget_used"] == 0
    assert res["overall_farm_satisfaction_pct"] == 0.0


def test_compare_endpoint_and_presets_api():
    with TestClient(app) as client:
        # Presets endpoint works cleanly
        r_pre = client.get("/api/agribalance/presets")
        assert r_pre.status_code == 200
        presets = r_pre.json()
        assert presets["scenario_a"]["total_available_water_liters"] == 380000.0
        assert presets["scenario_a"]["total_available_fertilizer_kg"] == 500.0
        assert presets["scenario_a"]["total_budget_inr"] == 60000.0
        assert presets["scenario_b"]["total_available_water_liters"] == 180000.0
        assert presets["scenario_b"]["total_available_fertilizer_kg"] == 180.0
        assert presets["scenario_b"]["total_budget_inr"] == 25000.0

        # Auth via demo farmer session
        token = client.post("/api/auth/demo-session?role=farmer").json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # Compare both scenarios via API
        r_cmp = client.post(
            "/api/agribalance/compare",
            headers=headers,
            json={
                "title": "Pytest Normal vs Drought",
                "scenario_a": presets["scenario_a"],
                "scenario_b": presets["scenario_b"],
                "save_plans": True,
            },
        )
        assert r_cmp.status_code == 200
        body = r_cmp.json()
        _assert_feasible(body["scenario_a"], 380000, 500, 60000)
        _assert_feasible(body["scenario_b"], 180000, 180, 25000)
        assert body["scenario_a"]["overall_farm_satisfaction_pct"] > body["scenario_b"]["overall_farm_satisfaction_pct"]
        assert body["scenario_b"]["unmet_water_total"] > body["scenario_a"]["unmet_water_total"]
        assert body["scenario_b"]["unmet_fertilizer_total"] > body["scenario_a"]["unmet_fertilizer_total"]
        assert body["scenario_b"]["unmet_budget_total"] > body["scenario_a"]["unmet_budget_total"]
        assert body["plan_a_id"] is not None
        assert body["plan_b_id"] is not None

        # Verify PDF export includes new fertilizer plan cleanly
        r_pdf = client.get(f"/api/agribalance/plans/{body['plan_b_id']}/pdf", headers=headers)
        assert r_pdf.status_code == 200
        assert r_pdf.headers["content-type"] == "application/pdf"
