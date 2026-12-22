import uuid
from fastapi.testclient import TestClient
from app.main import app


def test_full_cropshield_api_flow():
    uid = uuid.uuid4().hex[:8]
    with TestClient(app) as client:
        # 1. Health
        r = client.get("/api/health")
        assert r.status_code == 200
        assert r.json()["status"] == "ok"

        # 2. Register a fresh farmer & test login + profile update
        mobile = f"99{int(uid, 16) % 100000000:08d}"
        r = client.post(
            "/api/auth/register",
            json={
                "full_name": "Kisan Tester",
                "mobile_number": mobile,
                "email": f"kisan.{uid}@cropshield.in",
                "role": "farmer",
                "state": "Madhya Pradesh",
                "district": "Ujjain",
                "village": "Tarana",
                "preferred_language": "hi",
                "total_land_area": 4.0,
                "soil_type": "Black Cotton Soil (Vertisol)",
                "password": "TestPassword123",
                "confirm_password": "TestPassword123",
            },
        )
        assert r.status_code == 201
        r_login = client.post(
            "/api/auth/login",
            json={"identifier": mobile, "password": "TestPassword123"},
        )
        assert r_login.status_code == 200

        # 3. Demo farmer session
        r = client.post("/api/auth/demo-session?role=farmer")
        assert r.status_code == 200
        token = r.json()["access_token"]
        headers = {"Authorization": f"Bearer {token}"}

        # 4. Dashboard & Crops
        r = client.get("/api/farm/dashboard", headers=headers)
        assert r.status_code == 200
        dash = r.json()
        assert len(dash["crops"]) >= 4
        assert dash["stats"]["total_crop_scans"] >= 3

        # 5. CropSense analyze using sample image
        r = client.post(
            "/api/cropsense/analyze",
            headers=headers,
            data={
                "crop_name": "Soybean",
                "plant_part": "Leaf",
                "growth_stage": "Pod Filling",
                "recent_rainfall_mm": "0",
                "weather_conditions": "Hot & Dry (36°C)",
                "visible_symptoms": "Leaves curling in afternoon heat",
                "sample_filename": "sample_soybean_heat_stress.jpg",
            },
        )
        assert r.status_code == 200
        scan = r.json()["scan"]
        assert len(scan["diagnosis"]["top_causes"]) == 3

        # 6. AgriBalance LP Optimization respecting constraints & Crop-to-Resource Loop
        r = client.post(
            "/api/agribalance/optimise",
            headers=headers,
            json={
                "scenario_name": "Test Drought LP",
                "total_available_water_liters": 150000,
                "total_budget_inr": 25000,
                "weather_scenario": "Drought",
                "expected_rainfall_mm": 0,
                "irrigation_availability": "Limited Borewell",
                "linked_scan_id": scan["id"],
                "crops": [
                    {
                        "crop_name": "Wheat",
                        "area_acres": 2.0,
                        "water_requirement_liters": 100000,
                        "budget_requirement_inr": 15000,
                        "growth_stage": "Grain Filling",
                        "priority": 1,
                    },
                    {
                        "crop_name": "Soybean",
                        "area_acres": 2.0,
                        "water_requirement_liters": 90000,
                        "budget_requirement_inr": 15000,
                        "growth_stage": "Pod Filling",
                        "priority": 1,
                    },
                ],
            },
        )
        assert r.status_code == 200
        plan_id = r.json()["plan_id"]
        res = r.json()["result"]
        assert res["total_water_used"] <= 150000.01
        assert res["total_budget_used"] <= 25000.01

        # 7. PDF download
        r = client.get(f"/api/agribalance/plans/{plan_id}/pdf", headers=headers)
        assert r.status_code == 200
        assert r.headers["content-type"] == "application/pdf"
        assert len(r.content) > 500

        # 8. Chatbot (Hindi & English)
        r = client.post(
            "/api/chatbot/message",
            headers=headers,
            json={"message": "Mere khet mein paani ki kami hai, main kya karun?", "language": "hi", "voice_input": True},
        )
        assert r.status_code == 200
        assert len(r.json()["reply"]) > 20

        # 9. Community Post, Like, Comment, Review & Gamification Quiz
        r = client.post(
            "/api/community/posts",
            headers=headers,
            data={"title": "Drip savings test", "content": "Saved 20% water on Wheat.", "crop_name": "Wheat", "category": "Water Saving"},
        )
        assert r.status_code == 200
        post_id = r.json()["post_id"]
        assert client.post(f"/api/community/posts/{post_id}/like", headers=headers).status_code == 200
        assert client.post(f"/api/community/posts/{post_id}/comments", headers=headers, json={"content": "Great tip!"}).status_code == 200
        assert client.post(
            "/api/community/reviews",
            headers=headers,
            json={"target_type": "agribalance", "rating": 5, "comment": "Very clear LP plan", "ai_prediction_correct": True},
        ).status_code == 200
        assert client.post(
            "/api/rewards/quiz",
            headers=headers,
            json={"quiz_id": "quiz_fungal_water", "selected_index": 1},
        ).json()["is_correct"] is True

        # 10. RBAC check: Farmer cannot access Admin or Expert
        assert client.get("/api/admin/overview", headers=headers).status_code == 403
        assert client.get("/api/expert/cases", headers=headers).status_code == 403

        # 11. Expert session & review submission
        exp_token = client.post("/api/auth/demo-session?role=expert").json()["access_token"]
        exp_headers = {"Authorization": f"Bearer {exp_token}"}
        cases = client.get("/api/expert/cases", headers=exp_headers).json()["cases"]
        assert len(cases) >= 1
        assert client.post(
            f"/api/expert/cases/{cases[0]['scan_id']}/review",
            headers=exp_headers,
            json={
                "status": "verified",
                "verified_diagnosis": "Confirmed Heat Stress",
                "expert_comments": "Leaf margin curling matches afternoon thermal stress.",
                "recommended_actions": "Apply straw mulching and irrigate early morning.",
                "resource_adjustment_advice": "Maintain moderate root-zone moisture.",
            },
        ).status_code == 200

        # 12. Admin session & management
        adm_token = client.post("/api/auth/demo-session?role=admin").json()["access_token"]
        adm_headers = {"Authorization": f"Bearer {adm_token}"}
        r = client.get("/api/admin/overview", headers=adm_headers)
        assert r.status_code == 200
        assert r.json()["stats"]["total_farmers"] >= 2
