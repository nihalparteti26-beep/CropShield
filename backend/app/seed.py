import secrets
from pathlib import Path
from PIL import Image, ImageDraw
from sqlalchemy.orm import Session
from .config import UPLOAD_DIR
from .auth import hash_password
from .models import (
    User,
    Farm,
    Crop,
    SoilInformation,
    CropScan,
    CropDiagnosisResult,
    ExpertVerification,
    ResourceInput,
    AllocationPlan,
    ScenarioComparison,
    CommunityPost,
    Comment,
    Review,
    Reward,
    Badge,
    Notification,
    CropKnowledge,
    AppSetting,
)
from .services.cropsense_service import analyze_crop_image
from .services.agribalance_service import run_agribalance_optimization


def _generate_sample_leaf_image(filename: str, style: str) -> str:
    """Generates realistic synthetic sample leaf images for Demo Mode testing."""
    path = UPLOAD_DIR / "scans" / filename
    if path.exists():
        return f"/uploads/scans/{filename}"

    img = Image.new("RGB", (400, 300), (232, 240, 232))
    draw = ImageDraw.Draw(img)

    # Soil / background subtle texture
    draw.rectangle([0, 0, 400, 300], fill=(215, 226, 212))

    if style == "heat_stress":
        # Dry pale olive-yellow leaf with scorched edges
        draw.polygon([(70, 170), (160, 65), (330, 110), (275, 235), (120, 225)], fill=(158, 174, 82))
        draw.line([(75, 170), (320, 115)], fill=(195, 185, 105), width=4)
        # Scorched dry tips
        draw.polygon([(290, 98), (335, 110), (305, 165)], fill=(175, 130, 72))
        draw.ellipse([210, 135, 265, 175], fill=(182, 162, 85))
    elif style == "fungal_spot":
        # Green leaf with distinct brown necrotic spots
        draw.polygon([(65, 160), (170, 55), (340, 120), (260, 245), (110, 220)], fill=(68, 138, 62))
        draw.line([(70, 160), (330, 122)], fill=(120, 175, 95), width=4)
        for cx, cy, r in [(155, 125, 14), (205, 165, 18), (245, 115, 12), (185, 95, 11), (265, 170, 15)]:
            draw.ellipse([cx - r - 3, cy - r - 3, cx + r + 3, cy + r + 3], fill=(180, 165, 55))
            draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=(95, 54, 34))
    elif style == "nutrient_yellow":
        # Pale chlorotic yellowish leaf
        draw.polygon([(70, 165), (175, 60), (335, 125), (265, 240), (115, 215)], fill=(198, 198, 72))
        draw.line([(75, 165), (325, 126)], fill=(165, 182, 78), width=4)
        draw.ellipse([150, 105, 250, 175], fill=(215, 208, 88))
    elif style == "uncertain_dark":
        # Dark, low-contrast ambiguous image to demonstrate uncertainty detection
        draw.rectangle([0, 0, 400, 300], fill=(28, 34, 28))
        draw.polygon([(120, 150), (200, 110), (280, 150), (220, 195)], fill=(45, 58, 42))
    else:
        # Healthy vibrant green leaf
        draw.polygon([(65, 160), (175, 55), (340, 120), (260, 245), (110, 220)], fill=(46, 142, 68))
        draw.line([(70, 160), (330, 122)], fill=(96, 185, 110), width=4)
        draw.line([(160, 140), (210, 90)], fill=(86, 172, 102), width=2)
        draw.line([(205, 134), (255, 185)], fill=(86, 172, 102), width=2)

    img.save(path, format="JPEG", quality=90)
    return f"/uploads/scans/{filename}"


def seed_reference_data(db: Session) -> None:
    """Crop reference values the app needs in every environment, including production."""
    if db.query(CropKnowledge).first():
        return

    knowledge = [
        ("Wheat", 48000, 5500, "15°C - 26°C", "Crown Root Initiation, Flowering, Grain Filling", "Medium", "Critical irrigation at CRI and Grain Filling boosts yield."),
        ("Soybean", 42000, 5200, "22°C - 32°C", "Flowering, Pod Filling", "Medium", "Sensitive to waterlogging and severe heat at pod filling."),
        ("Rice", 85000, 7200, "22°C - 35°C", "Tillering, Panicle Initiation, Flowering", "Low", "High moisture requirement during flowering; alternate wetting & drying saves water."),
        ("Maize", 45000, 5400, "20°C - 32°C", "Knee-High, Tasseling, Silking", "Medium-High", "Silking stage moisture deficit severely impacts cob filling."),
        ("Mustard", 28000, 4000, "14°C - 25°C", "Branching, Pod Formation", "High", "Drought tolerant oilseed; avoid excess irrigation."),
        ("Gram (Chickpea)", 24000, 3800, "15°C - 27°C", "Pre-flowering, Pod Development", "High", "Requires minimal irrigation; excess water encourages wilt."),
    ]
    for cname, w, b, temp, stages, tol, note in knowledge:
        db.add(
            CropKnowledge(
                crop_name=cname,
                water_per_acre_liters=w,
                budget_per_acre_inr=b,
                optimal_temp_range=temp,
                sensitive_stages=stages,
                drought_tolerance=tol,
                notes=note,
            )
        )
    db.flush()


def ensure_demo_accounts(db: Session) -> None:
    """Create any missing demo login, even if real users already exist."""
    for mobile, name, role in (
        ("9826100001", "Ramesh Patidar", "farmer"),
        ("9826200001", "Dr. Arvind Chouhan", "expert"),
        ("9826300001", "Priya Sharma", "admin"),
    ):
        if db.query(User).filter(User.mobile_number == mobile).first():
            continue
        user = User(
            full_name=name,
            mobile_number=mobile,
            role=role,
            state="Madhya Pradesh",
            district="Indore",
            village="Sanwer",
            password_hash=hash_password(secrets.token_urlsafe(32)),
        )
        db.add(user)
        db.flush()
        if role == "farmer":
            db.add(Farm(user_id=user.id, name="Demo Farm", state=user.state,
                        district=user.district, village=user.village))


def seed_database(db: Session) -> None:
    if db.query(User).count() > 0:
        return

    # 1. Users
    farmer1 = User(
        full_name="Ramesh Patidar",
        mobile_number="9826100001",
        email="ramesh.farmer@cropshield.in",
        role="farmer",
        state="Madhya Pradesh",
        district="Indore",
        village="Sanwer",
        preferred_language="en",
        total_land_area=8.5,
        soil_type="Black Cotton Soil (Vertisol)",
        password_hash=hash_password(secrets.token_urlsafe(32)),
        green_points=140,
    )
    farmer2 = User(
        full_name="Sunita Verma",
        mobile_number="9826100002",
        email="sunita.farmer@cropshield.in",
        role="farmer",
        state="Madhya Pradesh",
        district="Dewas",
        village="Sonkatch",
        preferred_language="hi",
        total_land_area=5.0,
        soil_type="Alluvial Loam",
        password_hash=hash_password(secrets.token_urlsafe(32)),
        green_points=95,
    )
    expert1 = User(
        full_name="Dr. Arvind Chouhan",
        mobile_number="9826200001",
        email="arvind.expert@cropshield.in",
        role="expert",
        state="Madhya Pradesh",
        district="Indore",
        village="KVK Kasturbagram",
        preferred_language="en",
        total_land_area=2.0,
        soil_type="Research Station",
        specialization="Plant Pathology & Water Management",
        password_hash=hash_password(secrets.token_urlsafe(32)),
        green_points=0,
    )
    admin1 = User(
        full_name="Priya Sharma (Admin)",
        mobile_number="9826300001",
        email="admin@cropshield.in",
        role="admin",
        state="Madhya Pradesh",
        district="Bhopal",
        village="State Agri Command",
        preferred_language="en",
        total_land_area=1.0,
        soil_type="N/A",
        password_hash=hash_password(secrets.token_urlsafe(32)),
        green_points=0,
    )
    db.add_all([farmer1, farmer2, expert1, admin1])
    db.flush()

    # 2. Farms
    farm1 = Farm(
        user_id=farmer1.id,
        name="Patidar Smart Farm (Demo)",
        state="Madhya Pradesh",
        district="Indore",
        village="Sanwer",
        total_area_acres=8.5,
        soil_type="Black Cotton Soil (Vertisol)",
        irrigation_source="Borewell + Canal",
        available_water_liters=320000.0,
        remaining_budget_inr=42000.0,
        latitude=22.9676,
        longitude=75.8267,
    )
    farm2 = Farm(
        user_id=farmer2.id,
        name="Verma Krishi Plot",
        state="Madhya Pradesh",
        district="Dewas",
        village="Sonkatch",
        total_area_acres=5.0,
        soil_type="Alluvial Loam",
        irrigation_source="Tube Well",
        available_water_liters=190000.0,
        remaining_budget_inr=28000.0,
        latitude=22.9676,
        longitude=76.0534,
    )
    db.add_all([farm1, farm2])
    db.flush()

    # 3. Crops (Wheat, Soybean, Rice, Maize as required!)
    crops_f1 = [
        Crop(
            farm_id=farm1.id,
            user_id=farmer1.id,
            crop_name="Wheat",
            variety="Sharbati HI-1544",
            area_acres=3.0,
            growth_stage="Grain Filling",
            water_requirement_liters=145000.0,
            budget_requirement_inr=16000.0,
            priority=1,
            health_status="Healthy",
            sowing_date="2026-11-10",
        ),
        Crop(
            farm_id=farm1.id,
            user_id=farmer1.id,
            crop_name="Soybean",
            variety="JS-9560",
            area_acres=2.5,
            growth_stage="Pod Filling",
            water_requirement_liters=110000.0,
            budget_requirement_inr=14000.0,
            priority=1,
            health_status="Heat & Moisture Stress (Demo Scan)",
            sowing_date="2026-10-05",
        ),
        Crop(
            farm_id=farm1.id,
            user_id=farmer1.id,
            crop_name="Rice",
            variety="Pusa Basmati 1121",
            area_acres=1.5,
            growth_stage="Flowering",
            water_requirement_liters=135000.0,
            budget_requirement_inr=11000.0,
            priority=2,
            health_status="Healthy",
            sowing_date="2026-09-20",
        ),
        Crop(
            farm_id=farm1.id,
            user_id=farmer1.id,
            crop_name="Maize",
            variety="HQPM-1",
            area_acres=1.5,
            growth_stage="Vegetative",
            water_requirement_liters=75000.0,
            budget_requirement_inr=8500.0,
            priority=3,
            health_status="Healthy",
            sowing_date="2026-10-25",
        ),
    ]
    db.add_all(crops_f1)

    # 4. Soil Information
    db.add(
        SoilInformation(
            farm_id=farm1.id,
            user_id=farmer1.id,
            soil_type="Black Cotton Soil (Vertisol)",
            ph_level=7.3,
            moisture_pct=34.0,
            organic_carbon_pct=0.58,
            nitrogen_level="Medium-Low",
            phosphorus_level="Medium",
            potassium_level="High",
            notes="Sample Soil Health Card data (Demo)",
        )
    )

    # 5. Crop Knowledge Base
    seed_reference_data(db)

    # 6. Sample Leaf Images & CropScans
    soy_img = _generate_sample_leaf_image("sample_soybean_heat_stress.jpg", "heat_stress")
    wheat_img = _generate_sample_leaf_image("sample_wheat_fungal_spot.jpg", "fungal_spot")
    maize_img = _generate_sample_leaf_image("sample_maize_nutrient_yellow.jpg", "nutrient_yellow")
    uncertain_img = _generate_sample_leaf_image("sample_uncertain_dark.jpg", "uncertain_dark")
    healthy_img = _generate_sample_leaf_image("sample_rice_healthy.jpg", "healthy")

    demo_scans_spec = [
        {
            "crop_name": "Soybean",
            "plant_part": "Leaf",
            "growth_stage": "Pod Filling",
            "recent_rainfall_mm": 0.0,
            "recent_irrigation": "8 days ago",
            "weather_conditions": "Hot & Dry (36°C)",
            "visible_symptoms": "Leaves curling slightly during midday heat with dry scorched tips",
            "image_path": soy_img,
            "disk_path": str(UPLOAD_DIR / "scans" / "sample_soybean_heat_stress.jpg"),
        },
        {
            "crop_name": "Wheat",
            "plant_part": "Leaf",
            "growth_stage": "Grain Filling",
            "recent_rainfall_mm": 32.0,
            "recent_irrigation": "2 days ago",
            "weather_conditions": "Humid & Cloudy (27°C)",
            "visible_symptoms": "Dark brown spots with yellow halo on lower leaves",
            "image_path": wheat_img,
            "disk_path": str(UPLOAD_DIR / "scans" / "sample_wheat_fungal_spot.jpg"),
        },
        {
            "crop_name": "Maize",
            "plant_part": "Leaf",
            "growth_stage": "Vegetative",
            "recent_rainfall_mm": 5.0,
            "recent_irrigation": "5 days ago",
            "weather_conditions": "Warm (30°C)",
            "visible_symptoms": "Low light capture — uncertain sample for expert review",
            "image_path": uncertain_img,
            "disk_path": str(UPLOAD_DIR / "scans" / "sample_uncertain_dark.jpg"),
        },
    ]

    saved_scans = []
    for spec in demo_scans_spec:
        scan = CropScan(
            user_id=farmer1.id,
            farm_id=farm1.id,
            crop_name=spec["crop_name"],
            plant_part=spec["plant_part"],
            growth_stage=spec["growth_stage"],
            soil_type="Black Cotton Soil (Vertisol)",
            recent_rainfall_mm=spec["recent_rainfall_mm"],
            recent_irrigation=spec["recent_irrigation"],
            farm_location="Sanwer, Indore, Madhya Pradesh",
            weather_conditions=spec["weather_conditions"],
            visible_symptoms=spec["visible_symptoms"],
            image_path=spec["image_path"],
            is_demo=True,
        )
        db.add(scan)
        db.flush()
        res = analyze_crop_image(
            image_path=spec["disk_path"],
            crop_name=spec["crop_name"],
            plant_part=spec["plant_part"],
            growth_stage=spec["growth_stage"],
            soil_type="Black Cotton Soil (Vertisol)",
            recent_rainfall_mm=spec["recent_rainfall_mm"],
            recent_irrigation=spec["recent_irrigation"],
            weather_conditions=spec["weather_conditions"],
            visible_symptoms=spec["visible_symptoms"],
        )
        diag = CropDiagnosisResult(
            scan_id=scan.id,
            model_mode=res["model_mode"],
            model_version=res["model_version"],
            top_causes_json=res["top_causes"],
            primary_cause=res["primary_cause"],
            primary_category=res["primary_category"],
            primary_confidence=res["primary_confidence"],
            is_uncertain=res["is_uncertain"],
            uncertainty_reasons_json=res["uncertainty_reasons"],
            follow_up_questions_json=res["follow_up_questions"],
            symptoms_json=res["symptoms"],
            preventive_measures_json=res["preventive_measures"],
            safe_guidance_json=res["safe_guidance"],
            next_steps_json=res["next_steps"],
            expert_verification_recommended=res["expert_verification_recommended"],
            agribalance_signal_json=res["agribalance_signal"],
        )
        db.add(diag)
        if res["expert_verification_recommended"]:
            db.add(
                ExpertVerification(
                    scan_id=scan.id,
                    status="pending",
                )
            )
        saved_scans.append((scan, res))

    # 7. Sample Scenario A (Normal) & Scenario B (Drought) using real LP optimiser
    crop_list_demo = [
        {"crop_name": "Wheat", "area_acres": 3.0, "water_requirement_liters": 125000.0, "fertilizer_requirement_kg": 160.0, "budget_requirement_inr": 18000.0, "growth_stage": "Grain Filling", "priority": 1},
        {"crop_name": "Rice", "area_acres": 2.0, "water_requirement_liters": 175000.0, "fertilizer_requirement_kg": 180.0, "budget_requirement_inr": 22000.0, "growth_stage": "Flowering", "priority": 2},
        {"crop_name": "Soybean", "area_acres": 2.5, "water_requirement_liters": 95000.0, "fertilizer_requirement_kg": 100.0, "budget_requirement_inr": 15000.0, "growth_stage": "Pod Filling", "priority": 1, "health_category": "Weather Stress", "health_issue": "Heat & Moisture Stress"},
    ]

    ri_a = ResourceInput(
        user_id=farmer1.id,
        farm_id=farm1.id,
        total_available_water_liters=380000.0,
        total_available_fertilizer_kg=500.0,
        total_budget_inr=60000.0,
        total_available_land_acres=8.0,
        weather_scenario="Normal",
        expected_rainfall_mm=5.0,
        irrigation_availability="Canal & Borewell",
        crop_inputs_json=crop_list_demo,
        linked_scan_id=saved_scans[0][0].id,
    )
    db.add(ri_a)
    db.flush()
    opt_a = run_agribalance_optimization(
        total_available_water_liters=380000.0,
        total_available_fertilizer_kg=500.0,
        total_budget_inr=60000.0,
        total_available_land_acres=8.0,
        weather_scenario="Normal",
        expected_rainfall_mm=5.0,
        irrigation_availability="Canal & Borewell",
        crops=crop_list_demo,
        linked_scan_info=saved_scans[0][1],
    )
    plan_a = AllocationPlan(
        user_id=farmer1.id,
        resource_input_id=ri_a.id,
        scenario_name="Scenario 1: Normal Weather + High Budget (Demo)",
        solver_status=opt_a["solver_status"],
        total_water_available=opt_a["total_water_available"],
        total_water_used=opt_a["total_water_used"],
        total_fertilizer_available=opt_a["total_fertilizer_available"],
        total_fertilizer_used=opt_a["total_fertilizer_used"],
        total_budget_available=opt_a["total_budget_available"],
        total_budget_used=opt_a["total_budget_used"],
        unmet_water_total=opt_a["unmet_water_total"],
        unmet_fertilizer_total=opt_a["unmet_fertilizer_total"],
        unmet_budget_total=opt_a["unmet_budget_total"],
        overall_satisfaction_pct=opt_a["overall_farm_satisfaction_pct"],
        allocations_json=opt_a["allocations"],
        fixed_vs_smart_json=opt_a["fixed_vs_smart"],
        explanations_json=opt_a["explanations"],
        intelligence_loop_summary=opt_a["intelligence_loop_summary"],
        is_demo=True,
    )
    db.add(plan_a)
    db.flush()

    ri_b = ResourceInput(
        user_id=farmer1.id,
        farm_id=farm1.id,
        total_available_water_liters=180000.0,
        total_available_fertilizer_kg=180.0,
        total_budget_inr=25000.0,
        total_available_land_acres=8.0,
        weather_scenario="Drought",
        expected_rainfall_mm=0.0,
        irrigation_availability="Limited Borewell",
        crop_inputs_json=crop_list_demo,
        linked_scan_id=saved_scans[0][0].id,
    )
    db.add(ri_b)
    db.flush()
    opt_b = run_agribalance_optimization(
        total_available_water_liters=180000.0,
        total_available_fertilizer_kg=180.0,
        total_budget_inr=25000.0,
        total_available_land_acres=8.0,
        weather_scenario="Drought",
        expected_rainfall_mm=0.0,
        irrigation_availability="Limited Borewell",
        crops=crop_list_demo,
        linked_scan_info=saved_scans[0][1],
    )
    plan_b = AllocationPlan(
        user_id=farmer1.id,
        resource_input_id=ri_b.id,
        scenario_name="Scenario 2: Drought + Low Budget (Demo)",
        solver_status=opt_b["solver_status"],
        total_water_available=opt_b["total_water_available"],
        total_water_used=opt_b["total_water_used"],
        total_fertilizer_available=opt_b["total_fertilizer_available"],
        total_fertilizer_used=opt_b["total_fertilizer_used"],
        total_budget_available=opt_b["total_budget_available"],
        total_budget_used=opt_b["total_budget_used"],
        unmet_water_total=opt_b["unmet_water_total"],
        unmet_fertilizer_total=opt_b["unmet_fertilizer_total"],
        unmet_budget_total=opt_b["unmet_budget_total"],
        overall_satisfaction_pct=opt_b["overall_farm_satisfaction_pct"],
        allocations_json=opt_b["allocations"],
        fixed_vs_smart_json=opt_b["fixed_vs_smart"],
        explanations_json=opt_b["explanations"],
        intelligence_loop_summary=opt_b["intelligence_loop_summary"],
        is_demo=True,
    )
    db.add(plan_b)
    db.flush()

    db.add(
        ScenarioComparison(
            user_id=farmer1.id,
            title="Demo Comparison: Scenario A (Normal) vs Scenario B (Drought)",
            scenario_a_id=plan_a.id,
            scenario_b_id=plan_b.id,
            comparison_summary_json={
                "water_delta": round(opt_a["total_water_used"] - opt_b["total_water_used"], 2),
                "unmet_water_delta": round(opt_b["unmet_water_total"] - opt_a["unmet_water_total"], 2),
            },
        )
    )

    # 8. Community Posts & Comments
    post1 = CommunityPost(
        user_id=farmer1.id,
        title="Mulching + AgriBalance helped protect my Soybean pods during 36°C heat",
        content="When CropSense flagged heat stress on my Soybean plot, instead of flooding the whole farm, I applied straw mulching and targeted morning irrigation to Soybean & Wheat. Saved ~35,000 L water!",
        crop_name="Soybean",
        category="Water Saving",
        likes_count=14,
        liked_by_json=[farmer2.id],
        is_expert_answered=True,
    )
    post2 = CommunityPost(
        user_id=farmer2.id,
        title="Yellowing on lower Wheat leaves after heavy rain — should I irrigate?",
        content="After 2 days of heavy showers in Dewas, some lower Wheat leaves look pale yellow. Should I give extra water or check soil nutrients first?",
        crop_name="Wheat",
        category="Question",
        likes_count=8,
        liked_by_json=[farmer1.id],
        is_expert_answered=True,
    )
    db.add_all([post1, post2])
    db.flush()
    db.add(
        Comment(
            post_id=post2.id,
            user_id=expert1.id,
            content="Do NOT add extra water right now! Post-rain yellowing is often nitrogen leaching or temporary root oxygen stress. Let topsoil drain and verify with a Soil Health Card check.",
            is_expert_reply=True,
        )
    )

    # 9. Reviews
    db.add_all([
        Review(
            user_id=farmer1.id,
            target_type="cropsense",
            rating=5,
            comment="The Crop-to-Resource Intelligence Loop prevented me from wasting water on fungal spots.",
            ai_prediction_correct=True,
            followed_recommendation=True,
            actual_outcome="Pod drop stabilized within 5 days after mulching and targeted irrigation.",
            expert_verified=True,
            scan_id=saved_scans[0][0].id,
        ),
        Review(
            user_id=farmer2.id,
            target_type="agribalance",
            rating=5,
            comment="The drought scenario slider showed clearly why flowering Rice & Wheat needed priority.",
            ai_prediction_correct=True,
            followed_recommendation=True,
            actual_outcome="Managed entire 5-acre cycle within tight ₹28,000 budget.",
            expert_verified=False,
        ),
    ])

    # 10. Rewards & Badges
    db.add_all([
        Reward(user_id=farmer1.id, points=50, action_type="cropsense_scan", description="Completed CropSense AI field monitoring scans"),
        Reward(user_id=farmer1.id, points=50, action_type="agribalance_optimise", description="Optimised multi-crop water & budget with AgriBalance"),
        Reward(user_id=farmer1.id, points=40, action_type="intelligence_loop", description="Applied Crop-to-Resource Intelligence Loop guidance"),
        Badge(user_id=farmer1.id, badge_code="WATER_SAVER", badge_name="Water Saver", badge_description="Optimised water allocation with AgriBalance LP Engine"),
        Badge(user_id=farmer1.id, badge_code="HEALTHY_HARVEST", badge_name="Healthy Harvest", badge_description="Completed 2+ crop health scans with CropSense AI"),
        Badge(user_id=farmer1.id, badge_code="SMART_FARMER", badge_name="Smart Farmer", badge_description="Used the Crop-to-Resource Intelligence Loop"),
    ])

    # 11. Notifications
    db.add_all([
        Notification(
            user_id=farmer1.id,
            title="Crop-to-Resource Alert: Soybean Heat Stress",
            message="CropSense detected Heat & Moisture Stress on Soybean. AgriBalance has evaluated irrigation trade-offs across your 4 crops.",
            category="alert",
            action_link="/optimizer",
        ),
        Notification(
            user_id=farmer1.id,
            title="Expert Verification Pending on Maize Scan",
            message="Your low-light Maize scan was flagged as uncertain and queued for Dr. Arvind Chouhan.",
            category="expert",
            action_link="/history",
        ),
    ])

    # 12. App Settings
    db.add_all([
        AppSetting(key="demo_mode_banner", value="enabled", description="Show clearly labelled Demo Mode badges when external API keys or trained ML weights are unset"),
        AppSetting(key="uncertainty_threshold_pct", value="52.0", description="Minimum primary confidence percentage before triggering uncertainty alert"),
        AppSetting(key="default_language", value="en", description="Default portal language (en | hi | malwi)"),
    ])

    db.commit()
