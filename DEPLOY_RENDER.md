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
5. When prompted for `DATABASE_URL`, provide a PostgreSQL connection string. Do not commit it to GitHub. With Supabase, copy the **Session pooler** string: the direct connection is IPv6-only by default and Render cannot reach it.
6. Apply the Blueprint. The frontend and API URLs are linked automatically.

## Create the first administrator

Free services have no shell, so run this on your own computer after the API has deployed:

```bash
cd backend
pip install -r requirements.txt
# macOS / Linux
DATABASE_URL="your-connection-string" python -m app.create_admin
# Windows PowerShell
$env:DATABASE_URL="your-connection-string"; python -m app.create_admin
```

## Free-tier limits

- Each Free Render Web Service spins down after 15 minutes without inbound traffic. The next request can take about one minute to wake it.
- The workspace receives 750 free instance-hours per month shared by Free Web Services. Two services that are both kept awake continuously can exceed this allocation.
- Free Web Services have ephemeral filesystems. Uploaded CropSense/community images stored under `/tmp/cropshield-uploads` can disappear on restart, redeploy, or spin-down.
- Do not use SQLite for production. The backend requires PostgreSQL when `APP_ENV=production`.
- Render Free Postgres databases expire after 30 days, so this Blueprint asks you for an external PostgreSQL URL instead. Supabase Free is one option, but check its own pause, storage, backup, and quota limits before relying on it.
- Free hosting is useful for demos and prototypes, not durable production data or guaranteed always-on service.

## Environment

The Blueprint generates `JWT_SECRET_KEY` for the API and prompts for `DATABASE_URL`.
`render.yaml` sets the frontend's `VITE_API_BASE_URL` and the API's `FRONTEND_ORIGINS` from each service's Render URL. `VITE_API_BASE_URL` is baked in at build time, so redeploy the frontend if the API URL changes. If you add a custom domain, set these two values to the new URLs.
