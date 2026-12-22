# CropShield on Render: two Web Services (Free plan)

This configuration deploys BOTH the React frontend and FastAPI backend as Render **Web Services**:
- `cropshield-web`: Node.js Web Service that serves the built React/Vite SPA.
- `cropshield-api`: Python Web Service running FastAPI.

The frontend is not a Render Static Site. It runs a small Node HTTP server (`frontend/server.mjs`) so it can be created as a Web Service.

## Deploy

1. Push this project (including `render.yaml` and `frontend/server.mjs`) to GitHub.
2. Open https://dashboard.render.com/blueprints.
3. Choose New Blueprint Instance and connect the repository's `main` branch.
4. Review the two resources. Confirm BOTH have service type **Web Service** and plan **Free**.
5. When prompted for `DATABASE_URL`, provide a PostgreSQL connection string from a provider you choose (for example, Supabase Free). Do not commit it to GitHub.
6. Apply the Blueprint.
7. After the web frontend deploys, note its exact public URL. If it differs from `https://cropshield-web.onrender.com`, update backend `FRONTEND_ORIGINS` to the exact frontend origin and redeploy the API.
8. If Render assigns different names/URLs, update frontend `VITE_API_BASE_URL` to the exact API URL and redeploy the frontend. Vite reads this at build time.

## Free-tier limits

- Each Free Render Web Service spins down after 15 minutes without inbound traffic. The next request can take about one minute to wake it.
- The workspace receives 750 free instance-hours per month shared by Free Web Services. Two services that are both kept awake continuously can exceed this allocation.
- Free Web Services have ephemeral filesystems. Uploaded CropSense/community images stored under `/tmp/cropshield-uploads` can disappear on restart, redeploy, or spin-down.
- Do not use SQLite for production. The backend requires PostgreSQL when `APP_ENV=production`.
- Render Free Postgres databases expire after 30 days, so this Blueprint asks you for an external PostgreSQL URL instead. Supabase Free is one option, but check its own pause, storage, backup, and quota limits before relying on it.
- Free hosting is useful for demos and prototypes, not durable production data or guaranteed always-on service.

## Environment

The Blueprint generates `JWT_SECRET_KEY` for the API and prompts for `DATABASE_URL`.
The frontend's `VITE_API_BASE_URL` is baked into the frontend bundle during build.
The API allows the frontend origin through `FRONTEND_ORIGINS`.
