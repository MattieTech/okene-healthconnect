# Okene HealthConnect PHC-SDS — User & Administrator Operations Manual

**System:** Enhanced Primary Healthcare Service Delivery System (*Okene HealthConnect*)  
**Jurisdiction:** Okene Local Government Area, Kogi State, Nigeria  
**Compliance:** Nigeria Data Protection Act (NDPA) 2023 & National Health Act 2014

---

## 1. Role-Based Access Matrix (10 HOD Roles)

| Role | Primary Workspace | Core Capabilities |
| :--- | :--- | :--- |
| **System Administrator** | `/admin/dashboard` | Manage facilities, staff accounts, recommendation rules, audit ledger verification, and offline device revocation. |
| **PHC Administrator** | `/phc-admin/dashboard` | Manage facility operations, authorise pharmacy stock adjustments, review operational/NHMIS reports, and revoke facility offline devices. |
| **Medical Officer / Clinician** | `/doctor/dashboard` | Consultations, vital signs, diagnoses, prescriptions, lab orders, referrals, and preventive rule configuration/review. |
| **Nurse / Midwife** | `/nurse/dashboard` | Triage, ANC/PNC maternal care, family planning (restricted), child health & NPI immunisations, and referrals. |
| **Community Health Worker (CHW)** | `/chw/dashboard` | Household registry, CHW home visits, outreach campaigns, immunisation defaulter tracing, and offline field capture. |
| **Pharmacist** | `/pharmacy` | Strict FEFO prescription dispensing, batch/expiry monitoring, and predictive stock-out alerts. |
| **Laboratory Personnel** | `/laboratory` | Specimen tracking (`sample_collected`, `in_progress`) and diagnostic result entry with abnormal clinician alerts. |
| **Medical Records Officer** | `/records/dashboard` | Patient registration (`OKN-PHC-YYYY-NNNNNN`), QR card issuance, appointment check-in, and queue management. |
| **LGA Health Supervisor** | `/lga/dashboard` | De-identified multi-facility surveillance, operational KPIs, and NHMIS CSV exports (no patient PII). |
| **Patient / Caregiver** | `/patient/dashboard` | View personal/dependent EHR & QR card, book appointments, read EN/Ebira health education, and submit feedback. |

---

## 2. Offline-First PWA Field Operations

1. **Installing as a PWA:** Open Okene HealthConnect in Chrome/Edge on an Android tablet or desktop and click **Install App** (served via `/manifest.webmanifest` and `/sw.js`).
2. **Unlocking the Encrypted Vault:** Navigate to **Offline Sync** (`/offline-sync`) and enter your local vault passphrase. All offline captures are encrypted in-browser using **Web Crypto AES-GCM 256-bit** before storage in IndexedDB.
3. **Registering & Revoking Devices:** Click **Register This Browser** while online. If a field tablet is lost or stolen, a PHC Administrator or System Administrator must click **Remote Revoke** on `/offline-sync` immediately; any subsequent sync attempt is blocked with `403 DEVICE_REVOKED`.
4. **Resolving Sync Conflicts:** When reconnected, click **Sync Queued Records**. If a server record was updated more recently than the offline capture, choose **Overwrite Server with Local** or **Discard Local**.

---

## 3. Production Deployment & Backup (Docker / PostgreSQL)

1. Copy `.env.example` (or configure `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DJANGO_SECRET_KEY`, `DJANGO_ALLOWED_HOSTS`).
2. Launch the full stack:
   ```bash
   docker compose up -d --build
   ```
3. Verify health endpoint: `GET /api/v1/health/` returns `{"status": "operational"}`.
4. **Database Backup:** Run daily encrypted `pg_dump` snapshots of the `okene_pg_data` volume and verify SHA-256 audit chain integrity via `GET /api/v1/audit/verify/`.
