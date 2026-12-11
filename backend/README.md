# Okene HealthConnect — Django & DRF Modular Backend

Modular backend API for the **Enhanced Service Delivery System for Primary Healthcare Centres in Okene, Kogi State**, aligned with Sections 3.1, 6, 7, 8, and 14 of the Official HOD Software Development Guide.

## Quick Commands (via `uv`)

```powershell
# Install/sync dependencies
uv sync

# Apply migrations
uv run python manage.py migrate

# Seed clearly-labelled synthetic Okene LGA PHC data & 10 RBAC demo accounts
uv run python manage.py seed_okene_demo

# Run automated test suite
uv run python manage.py test

# Start API server on http://127.0.0.1:8000
uv run python manage.py runserver 8000
```

## Database Mode (`DATABASE_URL`)
- **Local Zero-Config Mode (Default):** Uses `backend/db.sqlite3` automatically when `DATABASE_URL` is omitted so offline demonstrations and tests work immediately.
- **PostgreSQL / Supabase Mode:** Set `DATABASE_URL=postgresql://user:password@host:5432/dbname` in `backend/.env` to run against local PostgreSQL or Supabase Postgres.
