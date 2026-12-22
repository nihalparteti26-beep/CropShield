import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

# Can be pointed at a persistent volume in production (e.g. /var/data/uploads).
UPLOAD_DIR = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads"))).expanduser()
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
(UPLOAD_DIR / "scans").mkdir(parents=True, exist_ok=True)
(UPLOAD_DIR / "community").mkdir(parents=True, exist_ok=True)

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{(BASE_DIR / 'cropshield.db').as_posix()}")
APP_ENV = os.getenv("APP_ENV", "development").strip().lower()
_is_production = APP_ENV == "production"
_default_secret = "" if _is_production else "LOCAL-ONLY-CHANGE-ME-CropShield-development-secret"
JWT_SECRET_KEY = os.getenv("JWT_SECRET_KEY", "").strip() or _default_secret
if _is_production and len(JWT_SECRET_KEY) < 32:
    raise RuntimeError("JWT_SECRET_KEY must be set to a random value of at least 32 characters in production.")
if not JWT_SECRET_KEY:
    raise RuntimeError("JWT_SECRET_KEY is required.")
DEMO_MODE_ENABLED = (os.getenv("DEMO_MODE_ENABLED", "false" if _is_production else "true").lower() == "true") and not _is_production
SEED_DEMO_DATA = (os.getenv("SEED_DEMO_DATA", "false" if _is_production else "true").lower() == "true") and not _is_production
RESET_TOKEN_EXPOSED_DEMO = (
    os.getenv("RESET_TOKEN_EXPOSED_DEMO", "false").lower() == "true" and not _is_production
)
MAX_UPLOAD_BYTES = int(os.getenv("MAX_UPLOAD_BYTES", str(8 * 1024 * 1024)))
RESET_TOKEN_TTL_MINUTES = int(os.getenv("RESET_TOKEN_TTL_MINUTES", "15"))
JWT_ALGORITHM = os.getenv("JWT_ALGORITHM", "HS256")
ACCESS_TOKEN_EXPIRE_MINUTES = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))

LLM_PROVIDER = os.getenv("LLM_PROVIDER", "auto")
OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "").strip()
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip()
GEMINI_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.0-flash")

CROPSENSE_MODEL_PATH = os.getenv("CROPSENSE_MODEL_PATH", "").strip()
CROPSENSE_MODEL_FRAMEWORK = os.getenv("CROPSENSE_MODEL_FRAMEWORK", "demo").strip()

OPENWEATHER_API_KEY = os.getenv("OPENWEATHER_API_KEY", "").strip()
WEATHER_TIMEOUT_SECONDS = float(os.getenv("WEATHER_TIMEOUT_SECONDS", "6"))

FRONTEND_ORIGINS = [
    origin.strip()
    for origin in os.getenv("FRONTEND_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173").split(",")
    if origin.strip()
]

SMTP_HOST = os.getenv("SMTP_HOST", "").strip()
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "").strip()
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM", "").strip()
SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() == "true"
if _is_production and DATABASE_URL.startswith("sqlite"):
    raise RuntimeError("Production deployments must configure DATABASE_URL with PostgreSQL.")
