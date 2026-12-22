from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from ..database import get_db
from ..models import WeatherRecord, User
from ..auth import get_optional_user
from ..services.weather_service import fetch_weather_for_location

router = APIRouter(prefix="/api/weather", tags=["Weather Monitoring"])


@router.get("/current")
async def get_current_weather(
    location: str = Query(default="Indore, Madhya Pradesh"),
    current_user: User | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    loc = location
    if not loc and current_user:
        loc = f"{current_user.district}, {current_user.state}"
    data = await fetch_weather_for_location(loc)

    rec = WeatherRecord(
        location_name=data["location_name"],
        latitude=data["latitude"],
        longitude=data["longitude"],
        temperature_c=data["temperature_c"],
        humidity_pct=data["humidity_pct"],
        rainfall_mm=data["rainfall_mm"],
        rainfall_probability_pct=data["rainfall_probability_pct"],
        wind_speed_kmh=data["wind_speed_kmh"],
        condition_text=data["condition_text"],
        forecast_json=data["forecast"],
        source_mode=data["source_mode"],
    )
    db.add(rec)
    db.commit()
    return {"weather": data}


@router.get("/history")
def get_weather_history(
    location: str | None = None,
    db: Session = Depends(get_db),
):
    q = db.query(WeatherRecord).order_by(WeatherRecord.fetched_at.desc())
    if location:
        q = q.filter(WeatherRecord.location_name.ilike(f"%{location}%"))
    records = q.limit(12).all()
    return {
        "history": [
            {
                "id": r.id,
                "location_name": r.location_name,
                "temperature_c": r.temperature_c,
                "humidity_pct": r.humidity_pct,
                "rainfall_mm": r.rainfall_mm,
                "rainfall_probability_pct": r.rainfall_probability_pct,
                "wind_speed_kmh": r.wind_speed_kmh,
                "condition_text": r.condition_text,
                "source_mode": r.source_mode,
                "fetched_at": r.fetched_at.isoformat() if r.fetched_at else None,
            }
            for r in records
        ]
    }
