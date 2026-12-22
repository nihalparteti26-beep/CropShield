# CropShield — Protect Your Crops. Optimise Your Resources. Empower Your Farming.

CropShield is a full-stack, AI-powered agricultural decision-support web application built with **React + TypeScript + Tailwind CSS + Recharts** on the frontend and **Python FastAPI + SQLAlchemy + SciPy HiGHS Linear Programming** on the backend.

## Defining Innovation: The Crop-to-Resource Intelligence Loop

> *"CropShield doesn't just detect crop problems. It helps farmers decide what to do next with the limited resources they have."*

1. **CropSense AI** evaluates leaf/stem/fruit images (Plant Diseases, Nutrient Deficiencies, Weather Stress, or Healthy Foliage) with ranked Top-3 causes and **uncertainty-aware diagnosis** (automatically flagging low-confidence or poor-quality photos and routing them to Agricultural Experts).
2. **Weather & Soil Context** enriches the diagnosis.
3. **AgriBalance Linear Programming Engine** receives the health signal and computes mathematically optimal water and budget distribution across **Wheat, Soybean, Rice, Maize** and custom crops—never exceeding available water or budget, and never blindly assuming every crop issue is solved by adding more water (e.g., capping water on fungal disease plots to prevent spread while reallocating saved water).

---

## Project Structure

```text
cropshield/
├── backend/
│   ├── app/
│   │   ├── main.py                  # FastAPI entry point + CORS + DB lifespan seed
│   │   ├── config.py                # Environment variable configuration
│   │   ├── database.py              # SQLAlchemy engine & session (SQLite default / PostgreSQL ready)
│   │   ├── models.py                # 20 relational tables (Users, Farms, Crops, Scans, LP Plans, etc.)
│   │   ├── auth.py                  # bcrypt password hashing + JWT bearer auth + RBAC
│   │   ├── schemas.py               # Pydantic request schemas
│   │   ├── seed.py                  # Demo data & synthetic sample leaf images
│   │   ├── services/
│   │   │   ├── cropsense_service.py # Pluggable ML model hook + labelled Demo CV Inference Mode
│   │   │   ├── agribalance_service.py # SciPy HiGHS Linear Programming optimiser
│   │   │   ├── weather_service.py   # Open-Meteo / OpenWeatherMap live client + labelled demo fallback
│   │   │   ├── chatbot_service.py   # OpenAI / Gemini API integration + contextual demo mode
│   │   │   ├── pdf_service.py       # ReportLab downloadable PDF generator
│   │   │   └── gamification_service.py # Green Points & 6 achievement badges
│   │   └── routers/                 # Modular REST APIs for all modules
│   ├── tests/test_api.py            # Automated end-to-end pytest integration suite
│   ├── requirements.txt
│   └── .env.example
└── frontend/
    ├── public/images/               # Agricultural photography assets
    ├── src/
    │   ├── i18n/                    # English, Hindi, and Malwi i18n architecture
    │   ├── components/              # AnnDwar-inspired Navbar & collapsible Sidebar
    │   └── pages/                   # Landing, Auth, Dashboards, CropSense, AgriBalance, Simulator, etc.
    ├── package.json
    └── vite.config.ts               # Dev proxy (/api & /uploads -> 127.0.0.1:8000)
```

---

## Setup Instructions

### 1. Backend Setup (Python 3.11+ / FastAPI)

```powershell
cd cropshield\backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

API docs will be available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup (Node.js 20+ / React + Vite)

```powershell
cd cropshield\frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Environment Variables (`backend/.env`)

| Variable | Description | Default / Fallback |
| --- | --- | --- |
| `DATABASE_URL` | SQLite or PostgreSQL/Supabase connection string | `sqlite:///./cropshield.db` |
| `JWT_SECRET_KEY` | Secret key for signing JWT auth tokens | Dev default (change in prod!) |
| `LLM_PROVIDER` | `auto`, `openai`, or `gemini` | `auto` (Demo Contextual AI if no key) |
| `OPENAI_API_KEY` | OpenAI API key for Kisan Saathi AI | Empty (triggers labelled Demo Mode) |
| `GEMINI_API_KEY` | Google Gemini API key for Kisan Saathi AI | Empty (triggers labelled Demo Mode) |
| `CROPSENSE_MODEL_PATH` | Path to trained PyTorch/ONNX/TF PlantVillage weights | Empty (triggers Demo CV Inference Mode) |
| `OPENWEATHER_API_KEY` | Optional OpenWeatherMap key (Open-Meteo runs free without key) | Empty |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_FROM` | Optional email delivery for password recovery | Empty / disabled |
| `APP_ENV`, `DEMO_MODE_ENABLED`, `SEED_DEMO_DATA` | Runtime environment and development demo controls | Development defaults |

---

## Development demo data

In development, the database can be seeded with sample farmer, expert, and administrator profiles, crop records, sample images, allocation plans, and community activity. The login page shows one-click demo access only in Vite development mode. Demo sessions and demo seeding are disabled by default in production.

Do not use demo accounts or sample data as real farmer records.

---

## Running Automated Tests

```powershell
cd cropshield\backend
.\.venv\Scripts\python.exe -m pytest -v
```


## Security and production deployment

- Set `APP_ENV=production` and provide a unique `JWT_SECRET_KEY` (at least 32 characters).
- Keep `DEMO_MODE_ENABLED=false`, `SEED_DEMO_DATA=false`, and `RESET_TOKEN_EXPOSED_DEMO=false` in production.
- Demo users are seeded only in development. Their passwords are random and not printed or stored as default credentials.
- To bootstrap the first production administrator, run `python -m app.create_admin` from the backend directory after configuring the production environment.
- Configure `FRONTEND_ORIGINS` with the exact deployed frontend origin(s).
- Configure `DATABASE_URL` with managed PostgreSQL for production and install dependencies from `backend/requirements.txt`.
- Set `MAX_UPLOAD_BYTES` to the upload limit appropriate for your hosting plan. CropSense validates image contents and rejects unsupported or oversized files.
- CropSense currently runs a clearly labelled heuristic computer-vision prototype. It is not a trained plant-disease classifier. A validated model artifact and inference adapter are still required before presenting its output as a medically/agronomically reliable AI diagnosis.
- Password reset tokens are hashed and expire. Configure the `SMTP_*` environment variables for email-based recovery; SMS delivery is not included. If SMTP is not configured, users must contact the site administrator for account recovery.
- Serve the frontend and API behind HTTPS. When using separate domains, set `VITE_API_BASE_URL` and configure backend CORS accordingly.

## Online deployment

See [DEPLOY_RENDER.md](DEPLOY_RENDER.md) for the Render deployment guide and resource-cost notes. A `render.yaml` Blueprint is included.
