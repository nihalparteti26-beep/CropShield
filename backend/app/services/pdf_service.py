import io
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle


def generate_allocation_pdf(plan_data: dict, farmer_name: str, location: str) -> bytes:
    """Generates a clean, downloadable PDF report for an AgriBalance allocation plan."""
    buffer = io.BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, rightMargin=36, leftMargin=36, topMargin=36, bottomMargin=36)
    styles = getSampleStyleSheet()

    title_style = ParagraphStyle(
        "CropShieldTitle",
        parent=styles["Heading1"],
        fontSize=18,
        textColor=colors.HexColor("#174F35"),
        spaceAfter=6,
    )
    subtitle_style = ParagraphStyle(
        "CropShieldSub",
        parent=styles["Normal"],
        fontSize=10,
        textColor=colors.HexColor("#287A4B"),
        spaceAfter=14,
    )
    section_style = ParagraphStyle(
        "SectionHead",
        parent=styles["Heading2"],
        fontSize=12,
        textColor=colors.HexColor("#174F35"),
        spaceBefore=12,
        spaceAfter=6,
    )

    elements = []
    elements.append(Paragraph("CropShield - AgriBalance Resource Allocation Report", title_style))
    elements.append(
        Paragraph(
            "Protect Your Crops. Optimise Your Resources. Empower Your Farming.",
            subtitle_style,
        )
    )

    elements.append(Paragraph(f"<b>Farmer:</b> {farmer_name} &nbsp;&nbsp;|&nbsp;&nbsp; <b>Location:</b> {location}", styles["Normal"]))
    elements.append(
        Paragraph(
            f"<b>Scenario:</b> {plan_data.get('scenario_name', 'Smart Allocation')} &nbsp;&nbsp;|&nbsp;&nbsp; "
            f"<b>Solver:</b> {plan_data.get('solver_status', 'LP Optimal')}",
            styles["Normal"],
        )
    )
    elements.append(Spacer(1, 10))

    # Summary KPI table
    summary_rows = [
        ["Metric", "Available", "Allocated (Smart LP)", "Remaining / Unmet"],
        [
            "Water (Liters)",
            f"{plan_data['total_water_available']:,.0f} L",
            f"{plan_data['total_water_used']:,.0f} L",
            f"Rem: {plan_data.get('remaining_water_liters', 0):,.0f} L | Unmet: {plan_data['unmet_water_total']:,.0f} L",
        ],
        [
            "Fertilizer (kg)",
            f"{plan_data.get('total_fertilizer_available', 0):,.1f} kg",
            f"{plan_data.get('total_fertilizer_used', 0):,.1f} kg",
            f"Rem: {plan_data.get('remaining_fertilizer_kg', 0):,.1f} kg | Unmet: {plan_data.get('unmet_fertilizer_total', 0):,.1f} kg",
        ],
        [
            "Budget (INR)",
            f"Rs. {plan_data['total_budget_available']:,.0f}",
            f"Rs. {plan_data['total_budget_used']:,.0f}",
            f"Rem: Rs. {plan_data.get('remaining_budget_inr', 0):,.0f} | Unmet: Rs. {plan_data['unmet_budget_total']:,.0f}",
        ],
    ]
    t_sum = Table(summary_rows, colWidths=[95, 110, 120, 195])
    t_sum.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#174F35")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8.5),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#C7DEC9")),
            ("BACKGROUND", (0, 1), (-1, -1), colors.HexColor("#F7FAF7")),
            ("PADDING", (0, 0), (-1, -1), 6),
        ])
    )
    elements.append(t_sum)

    elements.append(Paragraph("Crop-by-Crop Optimised Allocation", section_style))
    crop_rows = [["Crop", "Area", "Stage", "Water (L)", "Fert (kg)", "Budget (Rs.)", "Satisf.%"]]
    for a in plan_data.get("allocations", []):
        sat = a.get("overall_satisfaction_pct", a.get("water_satisfaction_pct", 0))
        crop_rows.append([
            a["crop_name"],
            f"{a['area_acres']} ac",
            a["growth_stage"],
            f"{a['optimised_water_liters']:,.0f}",
            f"{a.get('allocated_fertilizer_kg', 0):,.1f}",
            f"{a['optimised_budget_inr']:,.0f}",
            f"{sat:.1f}%",
        ])
    t_crop = Table(crop_rows, colWidths=[75, 50, 85, 85, 70, 85, 70])
    t_crop.setStyle(
        TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#287A4B")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("FONTSIZE", (0, 0), (-1, -1), 8),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D2E3D4")),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#E8F3EA")]),
            ("PADDING", (0, 0), (-1, -1), 5),
        ])
    )
    elements.append(t_crop)

    elements.append(Paragraph("Crop-to-Resource Intelligence Loop", section_style))
    elements.append(Paragraph(plan_data.get("intelligence_loop_summary", "Standard optimization."), styles["Normal"]))

    elements.append(Paragraph("Explainable Recommendations", section_style))
    for exp in plan_data.get("explanations", []):
        elements.append(Paragraph(f"• {exp}", styles["Normal"]))
        elements.append(Spacer(1, 3))

    doc.build(elements)
    buffer.seek(0)
    return buffer.read()
