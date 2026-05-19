# Construction Monitoring (Inventory + Budget + Progress)

This repo uses a local Python virtual environment at `.venv`.

## Setup

```bash
python3 -m venv .venv
. .venv/bin/activate
pip install -r requirements.txt
```

## Next steps

- Backend API and database schema will live in `backend/`.
- Frontend UI lives in `frontend/` (optional).

## Run the API (dev)

```bash
. .venv/bin/activate
uvicorn backend.app.main:app --reload --port 8000
```

## Run the frontend (dev)

```bash
cd frontend
npm install
npm run dev
```

If your API is not on port 8000, set `frontend/.env` using `frontend/.env.example`.

## Login (dev default)

- Username: `APSoliman`
- Password: `APSoliman07071955`

## Deploy (persistent, recommended)

This app can be deployed with a persistent Postgres database using mostly-free tiers.

### Recommended stack (least effort)
- **Database**: Neon Postgres (free tier)
- **Backend**: Render (FastAPI web service)
- **Frontend**: Vercel (Vite static site)

### Backend environment variables
Set these in your backend host (e.g. Render):
- **`DATABASE_URL`**: Postgres URL. Example format for SQLAlchemy + psycopg: `postgresql+psycopg://USER:PASSWORD@HOST:PORT/DBNAME`
- **`JWT_SECRET`**: long random string
- **`ENV`**: `production` on Render (recommended)
- **`CORS_ORIGINS`**: optional; comma-separated extra origins (e.g. a custom domain). All `*.vercel.app` URLs are allowed automatically in production.

### Frontend environment variables
Set these in your frontend host (e.g. Vercel):
- **`VITE_API_BASE`**: your backend base URL, e.g. `https://your-backend.onrender.com`

### Notes
- SQLite is fine for local dev, but for production use Postgres.
- Startup SQLite migrations are automatically skipped on Postgres; the app will still ensure a `default` project exists.

## Load sample CSV data

This repo includes example CSVs in `sample_data/`. Import them into the local SQLite DB:

```bash
. .venv/bin/activate
python backend/scripts/import_csv.py
```

Then refresh the UI (Dashboard/Reports) to see charts, rollups, and exports populated.

## Core endpoints

- `POST /auth/login`
- `GET/POST/PATCH /materials`
- `GET/POST /planning` (planned bill of materials)
- `GET/POST /deliveries`
- `GET/POST /usage`
- `GET /dashboard` (summary + rollups + daily trends)
- `GET /reports/inventory.csv`
- `GET /reports/deliveries.csv`
- `GET /reports/usage.csv`


