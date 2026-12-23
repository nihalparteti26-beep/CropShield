from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from .config import FRONTEND_ORIGINS, UPLOAD_DIR, SEED_DEMO_DATA
from .database import Base, engine, SessionLocal
from .seed import seed_database, seed_reference_data
from .routers import (
    auth_router,
    farm_router,
    cropsense_router,
    agribalance_router,
    weather_router,
    chatbot_router,
    community_router,
    gamification_router,
    expert_router,
    admin_router,
)


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        if SEED_DEMO_DATA:
            seed_database(db)
        seed_reference_data(db)
        db.commit()
    finally:
        db.close()
    yield


app = FastAPI(
    title="CropShield AI API",
    description="AI-powered Crop Health Detection & Linear Programming Resource Optimisation Platform",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=FRONTEND_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Community attachments are intentionally public; private CropSense scans are served
# through an ownership-checked endpoint, never a public static directory.
community_uploads = UPLOAD_DIR / "community"
community_uploads.mkdir(parents=True, exist_ok=True)
app.mount("/uploads/community", StaticFiles(directory=str(community_uploads)), name="community_uploads")

app.include_router(auth_router.router)
app.include_router(farm_router.router)
app.include_router(cropsense_router.router)
app.include_router(agribalance_router.router)
app.include_router(weather_router.router)
app.include_router(chatbot_router.router)
app.include_router(community_router.router)
app.include_router(gamification_router.router)
app.include_router(expert_router.router)
app.include_router(admin_router.router)


@app.get("/api/health")
def health_check():
    return {"status": "ok", "service": "CropShield API"}
