from datetime import datetime, timezone
from typing import Dict, Any, Tuple
import logging
import httpx
from ..config import OPENWEATHER_API_KEY, WEATHER_TIMEOUT_SECONDS

logger = logging.getLogger(__name__)


DISTRICT_COORDS: Dict[str, Tuple[float, float]] = {
    "indore": (22.7196, 75.8577),
    "sanwer": (22.9676, 75.8267),
    "bhopal": (23.2599, 77.4126),
    "ujjain": (23.1765, 75.7885),
    "dewas": (22.9676, 76.0534),
    "sehor": (23.2032, 77.0844),
    "sehore": (23.2032, 77.0844),
    "jabalpur": (23.1815, 79.9864),
    "pune": (18.5204, 73.8567),
    "nashik": (19.9975, 73.7898),
    "ludhiana": (30.9010, 75.8573),
    "karnal": (29.6857, 76.9905),
    "jaipur": (26.9124, 75.7873),
    "nagpur": (21.1458, 79.0882),
    "lucknow": (26.8467, 80.9462),
}


def _resolve_coordinates(location: str) -> Tuple[float, float]:
    loc_lower = (location or "Indore").lower()
    for key, coords in DISTRICT_COORDS.items():
        if key in loc_lower:
            return coords
    return (22.9676, 75.8267)  # Default Sanwer, Indore


def _wmo_code_to_text(code: int) -> str:
    if code == 0:
        return "Clear Sky"
    if code in (1, 2, 3):
        return "Partly Cloudy"
    if code in (45, 48):
        return "Fog / Mist"
    if code in (51, 53, 55, 61, 63, 65, 80, 81, 82):
        return "Rain Showers"
    if code in (95, 96, 99):
        return "Thunderstorm"
    return "Warm & Partly Cloudy"


async def fetch_weather_for_location(location: str) -> Dict[str, Any]:
    """
    Fetches live weather from Open-Meteo (or OpenWeatherMap if key provided).
    If live weather cannot be retrieved (e.g. offline/timeout), returns a clearly labelled
    demo_fallback payload instead of pretending live data succeeded.
    """
    lat, lon = _resolve_coordinates(location)

    # 1. Try OpenWeatherMap if configured
    if OPENWEATHER_API_KEY:
        try:
            async with httpx.AsyncClient(timeout=WEATHER_TIMEOUT_SECONDS) as client:
                # Look up places that are not in the preset list
                if not any(k in (location or "").lower() for k in DISTRICT_COORDS):
                    geo = await client.get(
                        "https://api.openweathermap.org/geo/1.0/direct",
                        params={"q": location.split(",")[0].strip(), "limit": 1, "appid": OPENWEATHER_API_KEY},
                    )
                    if geo.status_code == 200 and geo.json():
                        lat, lon = float(geo.json()[0]["lat"]), float(geo.json()[0]["lon"])

                resp = await client.get(
                    "https://api.openweathermap.org/data/2.5/weather",
                    params={"lat": lat, "lon": lon, "appid": OPENWEATHER_API_KEY, "units": "metric"},
                )
                if resp.status_code != 200:
                    logger.warning("OpenWeatherMap returned HTTP %s", resp.status_code)
                else:
                    data = resp.json()
                    f_resp = await client.get(
                        "https://api.openweathermap.org/data/2.5/forecast",
                        params={"lat": lat, "lon": lon, "appid": OPENWEATHER_API_KEY, "units": "metric"},
                    )
                    forecast = []
                    if f_resp.status_code == 200:
                        f_data = f_resp.json().get("list", [])
                        seen_days = set()
                        for item in f_data:
                            day = item["dt_txt"][:10]
                            if day not in seen_days:
                                seen_days.add(day)
                                forecast.append({
                                    "date": day,
                                    "temp_max": round(item["main"]["temp_max"], 1),
                                    "temp_min": round(item["main"]["temp_min"], 1),
                                    "rain_mm": round(item.get("rain", {}).get("3h", 0.0), 1),
                                    "rain_prob": round(item.get("pop", 0.1) * 100, 0),
                                    "condition": item["weather"][0]["main"],
                                })
                            if len(forecast) >= 5:
                                break
                    return {
                        "location_name": location,
                        "latitude": lat,
                        "longitude": lon,
                        "temperature_c": round(data["main"]["temp"], 1),
                        "humidity_pct": round(data["main"]["humidity"], 1),
                        "rainfall_mm": round(data.get("rain", {}).get("1h", 0.0), 1),
                        "rainfall_probability_pct": forecast[0]["rain_prob"] if forecast else 15.0,
                        "wind_speed_kmh": round(data["wind"]["speed"] * 3.6, 1),
                        "condition_text": data["weather"][0]["description"].title(),
                        "forecast": forecast,
                        "source_mode": "openweather_live",
                        "is_live": True,
                        "status_message": "Live weather fetched from OpenWeatherMap API.",
                        "fetched_at": datetime.now(timezone.utc).isoformat(),
                    }
        except Exception as exc:
            logger.warning("OpenWeatherMap request failed: %s", type(exc).__name__)

    # 2. Try Open-Meteo (free, no key needed)
    try:
        async with httpx.AsyncClient(timeout=WEATHER_TIMEOUT_SECONDS) as client:
            # Geocode custom location if not in preset dict
            if not any(k in (location or "").lower() for k in DISTRICT_COORDS):
                geo = await client.get(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    params={"name": location.split(",")[0].strip(), "count": 1},
                )
                if geo.status_code == 200 and geo.json().get("results"):
                    r0 = geo.json()["results"][0]
                    lat, lon = float(r0["latitude"]), float(r0["longitude"])

            resp = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params={
                    "latitude": lat,
                    "longitude": lon,
                    "current": "temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m,weather_code",
                    "daily": "weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max",
                    "timezone": "Asia/Kolkata",
                    "forecast_days": 5,
                },
            )
            if resp.status_code != 200:
                logger.warning("Open-Meteo returned HTTP %s", resp.status_code)
            else:
                data = resp.json()
                cur = data.get("current", {})
                daily = data.get("daily", {})
                dates = daily.get("time", [])
                forecast = []
                for idx, d in enumerate(dates):
                    forecast.append({
                        "date": d,
                        "temp_max": daily.get("temperature_2m_max", [32])[idx],
                        "temp_min": daily.get("temperature_2m_min", [18])[idx],
                        "rain_mm": daily.get("precipitation_sum", [0])[idx],
                        "rain_prob": daily.get("precipitation_probability_max", [15])[idx],
                        "condition": _wmo_code_to_text(daily.get("weather_code", [0])[idx]),
                    })

                return {
                    "location_name": location,
                    "latitude": lat,
                    "longitude": lon,
                    "temperature_c": float(cur.get("temperature_2m", 29.5)),
                    "humidity_pct": float(cur.get("relative_humidity_2m", 48.0)),
                    "rainfall_mm": float(cur.get("precipitation", 0.0)),
                    "rainfall_probability_pct": float(forecast[0]["rain_prob"]) if forecast else 15.0,
                    "wind_speed_kmh": float(cur.get("wind_speed_10m", 11.0)),
                    "condition_text": _wmo_code_to_text(int(cur.get("weather_code", 1))),
                    "forecast": forecast,
                    "source_mode": "open_meteo_live",
                    "is_live": True,
                    "status_message": "Live weather fetched from Open-Meteo API.",
                    "fetched_at": datetime.now(timezone.utc).isoformat(),
                }
    except Exception as exc:
        logger.warning("Open-Meteo request failed: %s", type(exc).__name__)

    # 3. Transparent Demo Fallback when offline / API unreachable
    return {
        "location_name": location,
        "latitude": lat,
        "longitude": lon,
        "temperature_c": 31.4,
        "humidity_pct": 44.0,
        "rainfall_mm": 0.0,
        "rainfall_probability_pct": 12.0,
        "wind_speed_kmh": 12.6,
        "condition_text": "Warm & Dry (Demo Fallback)",
        "forecast": [
            {"date": "Day 1", "temp_max": 32.0, "temp_min": 18.5, "rain_mm": 0.0, "rain_prob": 10, "condition": "Clear Sky"},
            {"date": "Day 2", "temp_max": 33.4, "temp_min": 19.0, "rain_mm": 0.0, "rain_prob": 15, "condition": "Warm & Sunny"},
            {"date": "Day 3", "temp_max": 34.1, "temp_min": 19.8, "rain_mm": 2.5, "rain_prob": 35, "condition": "Partly Cloudy"},
            {"date": "Day 4", "temp_max": 30.8, "temp_min": 18.2, "rain_mm": 8.0, "rain_prob": 55, "condition": "Light Showers"},
            {"date": "Day 5", "temp_max": 29.5, "temp_min": 17.5, "rain_mm": 1.0, "rain_prob": 20, "condition": "Partly Cloudy"},
        ],
        "source_mode": "demo_fallback",
        "is_live": False,
        "status_message": "Live weather service unavailable; displaying clearly labelled Demo Fallback weather data.",
        "fetched_at": datetime.now(timezone.utc).isoformat(),
    }
