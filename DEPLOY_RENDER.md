# Deploy CropShield online with Render

CropShield has two application services and one database:

- **Frontend:** React + Vite, hosted as a Render Static Site.
- **Backend:** FastAPI, hosted as a Render Web Service.
- **Database:** managed PostgreSQL.
- **File uploads:** a persistent disk mounted at `/var/data`.

The frontend being a Static Site does **not** mean CropShield is a static-only application. The frontend calls the separate FastAPI service for login, registration, CropSense, Weather, AgriBalance, Community, and other live features.

## Cost and data-retention warning

The included Blueprint selects paid resources so farmer records and uploaded photos are not intentionally stored on ephemeral services:

- API web service: Render `0.5c-512mb` plan (currently listed at $7/month).
- PostgreSQL compute: `0.1c-256mb` (currently listed at $6/month), plus provisioned database storage (the Blueprint requests 5 GB).
- Upload disk: 1 GB (Render currently lists SSD storage at $0.25/GB/month).
- Frontend static site: no compute charge.

Using current published rates, the base estimate is about **$14.75/month** before taxes, any usage overages, or pricing changes. Check Render's current dashboard estimate before you apply the Blueprint. Do not proceed unless you accept the charges.

A free preview is possible, but it is not suitable for persistent farmer data: Free web services spin down after 15 minutes idle and lose local filesystem changes on restart/redeploy; Free Postgres expires after 30 days. Free web services cannot attach persistent disks.

## A. Push the project to GitHub

1. Extract the `CropShield_Render_Deploy.zip`.
2. Open the inner `cropshield` folder in VS Code.
3. Open Terminal → New Terminal.
4. Run the following (replace the URL with your own new GitHub repository URL):

```powershell
git init
git add .
git commit -m "Prepare CropShield for Render deployment"
git branch -M main
git remote add origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

If Git says a remote named `origin` already exists, run:

```powershell
git remote set-url origin https://github.com/YOUR-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Before pushing, confirm that no `.env`, credentials, local database, or private user data is in the repository. The `.gitignore` excludes these files.

## B. Deploy using a Render Blueprint

1. Sign in at <https://dashboard.render.com/>.
2. Open <https://dashboard.render.com/blueprints>.
3. Select **New Blueprint Instance** / **New + → Blueprint**.
4. Connect GitHub and select the repository that contains `render.yaml` at its root.
5. Review all resources and the exact charges Render displays. The Blueprint creates `cropshield-api`, `cropshield-web`, and `cropshield-db`.
6. Apply only after checking that you accept the plan and cost.
7. Wait for both services and the database to finish provisioning.

Expected public URLs (provided those service names are available):

- Frontend: <https://cropshield-web.onrender.com>
- API health: <https://cropshield-api.onrender.com/api/health>
- API docs: <https://cropshield-api.onrender.com/docs>

If Render assigns different service hostnames, update:
- API service → Environment → `FRONTEND_ORIGINS` with the exact frontend origin, e.g. `https://your-web-service.onrender.com`.
- Frontend Static Site → Environment → `VITE_API_BASE_URL` with the API base URL, e.g. `https://your-api-service.onrender.com`.

Trigger a new frontend deploy after changing `VITE_API_BASE_URL` because Vite embeds `VITE_` variables at build time. Redeploy/restart the API after changing `FRONTEND_ORIGINS`.

## C. Create the first administrator

Production demo seeding is disabled, and public registration cannot create admin accounts.

After the API service deploys, open its **Shell** in Render and run:

```bash
python -m app.create_admin
```

The interactive command asks for the administrator's name, mobile number, optional email, and password. Keep the password private. Do not put it in GitHub or frontend environment variables.

Then use the normal registration form to create farmer accounts.

## D. Verify the deployment

1. Open the API health URL and confirm it returns `{"status":"ok","service":"CropShield API"}`.
2. Open the frontend URL.
3. Register a normal farmer account and sign in.
4. Test a CropSense upload, Weather, AgriBalance, Community, and logout/login.
5. Inspect the API logs if any request fails.

## Optional integrations and known limitations

- Password-reset email delivery requires SMTP settings configured as private backend environment variables (`SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, and `SMTP_FROM`).
- The built-in CropSense implementation is a heuristic computer-vision prototype, not a validated trained crop-disease model. Do not treat its results as agronomically verified diagnoses until a trained model is installed and evaluated.
- The chatbot is set to demo mode by default. Add a supported model provider and a private API key only if you want live model responses.
- This Blueprint uses the API disk for scan and community uploads. Do not remove or recreate the disk without backing up user uploads.
