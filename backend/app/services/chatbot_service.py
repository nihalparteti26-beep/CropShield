from typing import Dict, Any
import httpx
from ..config import LLM_PROVIDER, OPENAI_API_KEY, OPENAI_MODEL, GEMINI_API_KEY, GEMINI_MODEL


def _build_system_prompt(context: Dict[str, Any], language: str) -> str:
    lang_label = {"en": "English", "hi": "Hindi (Devanagari)", "malwi": "Malwi (regional Malwa Hindi dialect)"}.get(language, "English")
    return (
        f"You are Kisan Saathi AI, the smart agricultural advisor of CropShield. Respond clearly and helpfully in {lang_label}.\n"
        "Use the farmer's live farm context below when answering. Never invent pesticide dosages; give safe agronomic guidance and recommend expert consultation for uncertain diagnoses.\n"
        f"Farmer Context: {context}"
    )


async def generate_chatbot_reply(
    user_message: str,
    language: str,
    context: Dict[str, Any],
) -> Dict[str, Any]:
    """
    Generates a context-aware reply from OpenAI or Gemini if API keys are configured on the backend;
    otherwise uses a clearly labelled Demo Contextual Mode backed by the farmer's actual DB records.
    """
    system_prompt = _build_system_prompt(context, language)

    # 1. OpenAI if configured
    if OPENAI_API_KEY and LLM_PROVIDER in ("auto", "openai"):
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    "https://api.openai.com/v1/chat/completions",
                    headers={"Authorization": f"Bearer {OPENAI_API_KEY}"},
                    json={
                        "model": OPENAI_MODEL,
                        "messages": [
                            {"role": "system", "content": system_prompt},
                            {"role": "user", "content": user_message},
                        ],
                        "temperature": 0.4,
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    text = data["choices"][0]["message"]["content"]
                    return {"reply": text, "model_mode": f"openai_live ({OPENAI_MODEL})", "is_demo": False}
        except Exception:
            pass

    # 2. Gemini if configured
    if GEMINI_API_KEY and LLM_PROVIDER in ("auto", "gemini"):
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                resp = await client.post(
                    f"https://generativelanguage.googleapis.com/v1beta/models/{GEMINI_MODEL}:generateContent",
                    params={"key": GEMINI_API_KEY},
                    json={
                        "contents": [{"parts": [{"text": f"{system_prompt}\n\nFarmer Question: {user_message}"}]}],
                    },
                )
                if resp.status_code == 200:
                    data = resp.json()
                    text = data["candidates"][0]["content"]["parts"][0]["text"]
                    return {"reply": text, "model_mode": f"gemini_live ({GEMINI_MODEL})", "is_demo": False}
        except Exception:
            pass

    # 3. Clearly Labelled Demo Contextual AI Mode
    reply = _demo_contextual_reply(user_message, language, context)
    return {
        "reply": reply,
        "model_mode": "demo_contextual_ai",
        "is_demo": True,
    }


def _demo_contextual_reply(msg: str, language: str, ctx: Dict[str, Any]) -> str:
    q = msg.lower()
    farmer_name = ctx.get("farmer_name", "Farmer")
    water_l = ctx.get("available_water_liters", 0)
    budget_inr = ctx.get("remaining_budget_inr", 0)
    crops = ctx.get("crops", [])
    latest_scan = ctx.get("latest_scan")
    latest_plan = ctx.get("latest_plan")
    weather = ctx.get("weather", {})

    is_hi = language == "hi"
    is_malwi = language == "malwi"

    crop_names = ", ".join(c["crop_name"] for c in crops) if crops else ("गेहूँ, सोयाबीन" if is_hi else "Wheat, Soybean")

    # Latest crop health report explanation
    if any(k in q for k in ["report", "scan", "diagnosis", "रिपोर्ट", "जाँच", "जांच", "समस्या"]):
        if latest_scan:
            cause = latest_scan["primary_cause"]
            conf = latest_scan["primary_confidence"]
            crop = latest_scan["crop_name"]
            uncertain = latest_scan["is_uncertain"]
            note = latest_scan.get("tradeoff_note", "")
            if is_hi:
                return (
                    f"[डेमो AI मोड] नमस्ते {farmer_name} जी, आपकी नवीनतम CropSense रिपोर्ट ({crop}) में मुख्य संभावित कारण "
                    f"'{cause}' ({conf}% अनुमानित विश्वास) पाया गया है। "
                    f"{'⚠️ मॉडल अभी अनिश्चित है, इसलिए कृषि विशेषज्ञ से सत्यापन की सलाह है। ' if uncertain else ''}"
                    f"संसाधन सलाह: {note}"
                )
            if is_malwi:
                return (
                    f"[डेमो AI मोड] राम-राम {farmer_name} जी, थारी नई फसल जांच ({crop}) में '{cause}' ({conf}%) दिख रियो है। "
                    f"{'मॉडल पक्को नी है, तो कृषि डॉक्टर से सलाह जरूर लेजो। ' if uncertain else ''}{note}"
                )
            return (
                f"[Demo AI Mode] Hello {farmer_name}, your latest CropSense scan for {crop} identified '{cause}' "
                f"with {conf}% estimated confidence. "
                f"{'⚠️ Uncertainty flag is active—please consider expert verification or upload another clear photo. ' if uncertain else ''}"
                f"Resource guidance: {note}"
            )
        return (
            "[डेमो AI मोड] अभी तक कोई CropSense स्कैन सेव नहीं है। कृपया पहले 'Crop Health Scanner' में पत्ती की फोटो अपलोड करें।"
            if is_hi
            else "[Demo AI Mode] No CropSense scan is recorded yet. Upload a crop image in the Crop Health Scanner to generate your first diagnosis."
        )

    # Yellow leaves / nutrient deficiency
    if any(k in q for k in ["yellow", "पीली", "पीला", "chlorosis", "पत्ती"]):
        if is_hi:
            return (
                f"[डेमो AI मोड] पत्तियों का पीला पड़ना अक्सर नाइट्रोजन/पोषक तत्व की कमी, अधिक पानी से पोषक तत्व बहने, या शुरुआती तनाव के कारण होता है। "
                f"सुझाव: बिना मिट्टी परीक्षण के ज्यादा सिंचाई न करें, CropSense AI में पत्ती की फोटो स्कैन करें और संतुलित जैविक खाद पर ध्यान दें।"
            )
        if is_malwi:
            return (
                "[डेमो AI मोड] पत्ता पीला पड़ना खाद-नाइट्रोजन की कमी या जादा पाणी से हो सके है। जादा पाणी मत देजो, CropSense में फोटो जांचो ने माटी की जांच करावो।"
            )
        return (
            "[Demo AI Mode] Yellowing leaves commonly signal Nitrogen/nutrient deficiency, nutrient leaching from excess irrigation, or early root stress. "
            "Avoid over-watering, scan a clear leaf photo in CropSense AI, and consider a Soil Health Card check before applying nutrients."
        )

    # Water / irrigation / paani / drought
    if any(k in q for k in ["water", "irrigat", "paani", "पानी", "सिंचाई", "rain", "बारिश", "कम", "drought"]):
        temp = weather.get("temperature_c", 31)
        rain_prob = weather.get("rainfall_probability_pct", 15)
        if is_hi:
            return (
                f"[डेमो AI मोड] आपके फार्म ({crop_names}) में अभी {water_l:,.0f} लीटर पानी उपलब्ध है। "
                f"मौसम: {temp}°C, बारिश की संभावना {rain_prob}%। "
                f"यदि पानी कम है, तो AgriBalance में फूल/दाना भरने वाली अवस्था वाली फसलों को प्राथमिकता दें, सुबह/शाम सिंचाई करें और मल्चिंग अपनाएं।"
            )
        if is_malwi:
            return (
                f"[डेमो AI मोड] थारे खेत ({crop_names}) में अभी {water_l:,.0f} लीटर पाणी है ने मौसम {temp}°C (बारिश चांस {rain_prob}%) है। "
                "पाणी की कमी हो तो AgriBalance से जरूरी फसल ने पेला पाणी दो, दोपहर में सिंचाई मत करजो।"
            )
        return (
            f"[Demo AI Mode] Your farm ({crop_names}) currently has {water_l:,.0f} L water and ₹{budget_inr:,.0f} budget. "
            f"Weather is {temp}°C with {rain_prob}% rain probability. "
            "Prioritize irrigation for crops in Flowering or Grain Filling stages via AgriBalance, irrigate early morning/evening, and use residue mulching to cut evaporation."
        )

    # Budget / distribute / resource allocation
    if any(k in q for k in ["budget", "distribute", "allocat", "बजट", "बांट", "खर्च", "पैसा", "wheat", "soybean", "गेहूं", "गेहूँ", "सोयाबीन"]):
        if latest_plan:
            if is_hi:
                return (
                    f"[डेमो AI मोड] आपकी नवीनतम AgriBalance योजना ('{latest_plan['scenario_name']}') में "
                    f"{latest_plan['total_water_used']:,.0f} L पानी और ₹{latest_plan['total_budget_used']:,.0f} बजट आवंटित हुआ है। "
                    f"सारांश: {latest_plan['intelligence_loop_summary']}"
                )
            return (
                f"[Demo AI Mode] Based on your latest AgriBalance plan ('{latest_plan['scenario_name']}'), "
                f"{latest_plan['total_water_used']:,.0f} L water and ₹{latest_plan['total_budget_used']:,.0f} budget were allocated across {crop_names}. "
                f"Loop note: {latest_plan['intelligence_loop_summary']}"
            )
        if is_hi:
            return (
                f"[डेमो AI मोड] आपके पास {water_l:,.0f} L पानी और ₹{budget_inr:,.0f} बजट है। "
                "Resource Optimizer पेज खोलें जहाँ Linear Programming इंजन आपकी सभी फसलों के लिए सबसे सही बंटवारा निकालेगा।"
            )
        return (
            f"[Demo AI Mode] You have {water_l:,.0f} L water and ₹{budget_inr:,.0f} budget for {crop_names}. "
            "Open the AgriBalance Resource Optimizer to compute the mathematically optimal split across growth stages and weather conditions."
        )

    # Default helpful summary
    if is_hi:
        return (
            f"[डेमो AI मोड] नमस्ते {farmer_name} जी! मैं किसान साथी AI हूँ। आपके फार्म पर {crop_names} दर्ज हैं, "
            f"{water_l:,.0f} L पानी और ₹{budget_inr:,.0f} बजट उपलब्ध है। "
            "आप मुझसे फसल रोग, पीली पत्तियों, आज सिंचाई करें या नहीं, या पानी-बजट बंटवारे के बारे में पूछ सकते हैं।"
        )
    if is_malwi:
        return (
            f"[डेमो AI मोड] राम-राम {farmer_name} जी! थारे खेत पर {crop_names} है, {water_l:,.0f} L पाणी ने ₹{budget_inr:,.0f} बजट है। "
            "फसल बीमारी, सिंचाई या खाद-पाणी के बारे में पूछ सको हो।"
        )
    return (
        f"[Demo AI Mode] Namaste {farmer_name}! I am Kisan Saathi AI. Your farm currently tracks {crop_names} with "
        f"{water_l:,.0f} L available water and ₹{budget_inr:,.0f} remaining budget. "
        "Ask me about crop symptoms, whether to irrigate today, your latest CropSense report, or how to balance water and budget."
    )
