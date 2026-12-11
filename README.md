# Okene HealthConnect — Primary Healthcare Service Delivery System (PHC-SDS)

**Academic Software Engineering Project:** *Design and Implementation of an Enhanced Service Delivery System for Primary Healthcare Centres in Okene, Kogi State.*

## Architecture Overview (HOD Official Specification Aligned)
- **Frontend (`okene-healthconnect/`):** Next.js `16.5.1` (App Router, `src/proxy.ts`), React `19.3.1`, TypeScript `5`, Tailwind CSS `4.3.3`, signature Okene light-pink/berry healthcare design system.
- **Backend (`backend/`):** Python `3.12`, Django `5.2`, Django REST Framework, SimpleJWT, OpenAPI 3.0 / Swagger (`drf-spectacular`), Argon2id password hashing, 10-role facility-scoped RBAC, and SHA-256 hash-chained tamper-evident audit logging across 17 modular apps.
- **Database (`database/`):** Canonical normalized PostgreSQL schema (`database/schema/0001_complete_phc_schema.sql`) + Django ORM migrations supporting both PostgreSQL / Supabase (`DATABASE_URL`) and zero-config local execution (`backend/db.sqlite3`) for offline development and academic demonstrations.
- **Engineering Documentation (`documentation/`):**
  - `documentation/00_GAP_ANALYSIS_AND_ROADMAP.md`
  - `documentation/requirements/01_SOFTWARE_REQUIREMENTS_SPECIFICATION.md` (Stage 1 SRS)
  - `documentation/diagrams/02_UML_AND_SYSTEM_MODELS.md` (Stage 2 UML Diagrams)
  - `documentation/technical_manual/03_ARCHITECTURE_DFD_AND_DATABASE_DESIGN.md` (Stage 3 Architecture/DFDs & Stage 4 ERD)

## Running Locally

### 1. Start the Django + DRF Backend (`http://127.0.0.1:8000`)
```powershell
cd backend
uv run python manage.py migrate
uv run python manage.py seed_okene_demo
uv run python manage.py runserver 8000
```
- Interactive OpenAPI / Swagger Docs: `http://127.0.0.1:8000/api/docs/`

### 2. Start the Next.js 16 Frontend (`http://localhost:3000`)
```powershell
cd okene-healthconnect
npm run dev
```

## Synthetic Demonstration Accounts (All 10 HOD RBAC Roles)
> **Notice:** All seeded records are synthetic test fixtures (`[SYNTHETIC DEMO]`) in compliance with the Nigeria Data Protection Act (NDPA) 2023.  
> **Shared Demo Password:** `OkeneHealth2026!`

| Role | Email | Nigerian Phone | Login Portal | Canonical Workspace |
| :--- | :--- | :--- | :--- | :--- |
| **System Administrator** | `sysadmin@demo.okenehealth.ng` | `0803 100 0001` | `/staff/login` | `/super-admin/dashboard` |
| **PHC Administrator** | `phcadmin@demo.okenehealth.ng` | `0803 100 0002` | `/staff/login` | `/admin/dashboard` |
| **Medical Officer / Clinician** | `doctor@demo.okenehealth.ng` | `0803 100 0003` | `/staff/login` | `/doctor/dashboard` |
| **Nurse / Midwife** | `nurse@demo.okenehealth.ng` | `0803 100 0004` | `/staff/login` | `/nurse/dashboard` |
| **Community Health Worker** | `chw@demo.okenehealth.ng` | `0803 100 0005` | `/staff/login` | `/chw/dashboard` |
| **Pharmacist / Dispenser** | `pharmacist@demo.okenehealth.ng` | `0803 100 0006` | `/staff/login` | `/pharmacist/dashboard` |
| **Laboratory Personnel** | `lab@demo.okenehealth.ng` | `0803 100 0007` | `/staff/login` | `/lab/dashboard` |
| **Medical Records Officer** | `records@demo.okenehealth.ng` | `0803 100 0008` | `/staff/login` | `/records/dashboard` |
| **LGA Health Supervisor** | `supervisor@demo.okenehealth.ng` | `0803 100 0009` | `/staff/login` | `/supervisor/dashboard` |
| **Patient / Caregiver** | `patient@demo.okenehealth.ng` | `0803 100 0010` | `/login` | `/patient/dashboard` |
