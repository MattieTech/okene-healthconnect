# Gap Analysis, Architectural Evaluation & Implementation Roadmap

**Project Title:** Design and Implementation of an Enhanced Service Delivery System for Primary Healthcare Centres in Okene, Kogi State (*Okene HealthConnect*)  
**Refined Academic Title (HOD Section 17):** *Design and Implementation of an Intelligent and Integrated Primary Healthcare Service Delivery System for Enhanced Healthcare Access and Operational Efficiency in Okene, Kogi State*  
**Assessment Date:** December 2026  
**Primary Specification:** Official 31-Page HOD Software Development Guide

---

## 1. Executive Summary of Existing Codebase Inspection

An exhaustive inspection of the existing workspace (`okene-healthconnect/`) confirms that **Stages 01 and 02 of an initial Next.js + Supabase prototype** have been implemented with high frontend craftsmanship and zero TypeScript errors (`tsc --noEmit` passes cleanly).

### 1.1 Current Technology Stack
| Layer | Currently Implemented | HOD Target Specification (Section 3.1) | Alignment Status |
| :--- | :--- | :--- | :--- |
| **Frontend Framework** | Next.js `16.5.1` (App Router, `src/proxy.ts`), React `19.3.1`, TypeScript `5` | React.js / Next.js | **Aligned** |
| **Styling & UI Design** | Tailwind CSS `4.3.3`, custom Okene light-pink/berry tokens (`--blush`, `--soft`, `--accent`, `--berry`, `--warm`, `--ink`), `Manrope` font, `lucide-react` | Responsive, workflow-driven modern PHC interface; preserve light-pink healthcare identity | **Aligned (Preserve 100%)** |
| **Backend Application** | Next.js Server Actions (`src/lib/auth/actions.ts`) + `@supabase/ssr` direct client queries (Auth only; no REST API endpoints yet) | Python Django + Django REST Framework (DRF) exposing documented APIs | **Divergent — Architectural Decision Required** |
| **Database** | Supabase PostgreSQL (`supabase/migrations/0001_auth_and_profiles.sql` — 1 table: `public.profiles`) | PostgreSQL (22+ core normalized clinical, operational & audit entities) | **Aligned on Engine (PostgreSQL); Schema ~4% complete** |
| **Mobile & Offline** | Responsive web + `MobileTabBar`; no PWA manifest, Service Worker, or IndexedDB yet | Progressive Web App (PWA) + IndexedDB + Service Workers with encrypted offline sync | **Missing** |
| **Analytics & AI/ML** | None implemented | Rule-based Python preventive engine (Phase 1) -> Pandas, Chart.js, Scikit-learn (Phase 2) | **Missing** |
| **Notifications** | Supabase Auth email/OTP hooks only | SMS gateway + Email + Multilingual (English & validated Ebira) reminders | **Missing** |
| **Deployment & DevOps** | Standard Next.js dev scripts; no `.env.local`, Docker, Nginx, or test suite configured | Docker, Nginx, Linux-compatible deployment + unit/integration/security/performance tests | **Missing** |

---

## 2. Inventory of Existing Files & Working Features (To Be Preserved)

### 2.1 Visual Identity & Public Marketing Portal (`src/app/(marketing)` & `src/components/home`)
- **Brand System (`src/app/globals.css`, `src/components/brand/logo.tsx`):** Custom heart-and-medical-cross SVG emblem, warm editorial palette (`#FCE7EF` blush, `#FFF3F7` soft, `#E83E78` accent, `#A91F55` berry, `#FFFAFC` warm surface, `#292333` ink), accessible contrast, skip-to-content link, and `prefers-reduced-motion` support.
- **Public Landing Page (`/`):** Complete, responsive 8-section homepage (`Hero`, `Introduction`, `Services`, `HowItWorks`, `MaternalCare`, `Communication` with static `MessagePreview`, `FindPhc`, `FinalCta`) plus `SiteHeader`, `MobileNav`, `MobileTabBar`, and `SiteFooter`.
- **Placeholder Public Routes:** `/centres`, `/privacy`, and `/terms` currently render the `<ComingSoon />` placeholder component and need real database-backed/NDPA-compliant implementations.

### 2.2 Authentication, Onboarding & Initial RBAC (`src/app/(auth)`, `src/lib/auth`, `src/proxy.ts`)
- **Implemented Flows:**
  - Patient & general login (`/login`) accepting email or Nigerian phone number (`0803...` normalized to E.164 `+234...`).
  - Dedicated Staff login (`/staff/login`) rejecting non-staff accounts server-side.
  - Patient self-registration (`/register/patient`) with strict client/server validation, password strength checks, consent checkbox, and privilege-escalation prevention (always provisions `patient` role).
  - Password recovery (`/forgot-password`), password reset (`/reset-password`), and PKCE/OTP callback handler (`/auth/callback`).
  - Post-registration onboarding (`/patient/onboarding`) capturing preferred Okene ward/community and emergency contact details.
- **Security Strengths Already Present:**
  - Next.js 16 `src/proxy.ts` enforces server-verified session checks and role-prefix isolation (`/patient/*`, `/doctor/*`, `/nurse/*`, `/staff/*`, `/admin/*`, `/super-admin/*`).
  - Non-enumerating authentication error messages (`toSafeAuthMessage`) and open-redirect protection (`resolvePostLoginDestination`).
  - PostgreSQL trigger `prevent_unauthorized_profile_escalation()` blocking client-side tampering with `role`, `facility_id`, or `is_active`.
- **Protected Dashboards (`src/app/(protected)/*/dashboard/page.tsx`):**
  - Currently **all 6 role dashboards render `<RoleWorkspaceShell />`**, a static verification card stating *"The dedicated [role] dashboard module will be added in the next project stage."*

---

## 3. Comprehensive Module-by-Module Gap Analysis Against HOD Specification

| Module / Requirement | HOD Spec Ref | Current Status | Existing Assets | Gaps & Missing Functionality |
| :--- | :--- | :--- | :--- | :--- |
| **User Roles & RBAC (10 Roles)** | Sec 6 (p. 15–16) | **Partially Implemented (60%)** | 6 enum roles (`patient`, `doctor`, `nurse`, `healthcare_worker`, `facility_admin`, `super_admin`), route guards, 1 profile table | Missing distinct roles for **Community Health Worker (CHW)**, **Pharmacist / Drug Dispenser**, **Laboratory Personnel**, **Medical Records Officer**, and **LGA Health Supervisor** (currently lumped or absent). Missing granular permission matrix, facility-scoped data isolation across clinical tables, and sensitive-record (`HIV/reproductive`) access locks. |
| **A. Patient Management & EHR** | Sec 4.1 & 5.3 (p. 7, 14–15) | **Partially Implemented (15%)** | Self-registration & basic `profiles` fields (name, DOB, gender, phone, ward, emergency contact) | Missing staff-assisted registration by Medical Records Officers, Okene unique Patient ID generator (`OKN-PHC-YYYY-NNNNNN`), fuzzy duplicate detection (name + DOB + phone) with human review, longitudinal EHR view, allergies, chronic conditions, medical history, next-of-kin table, and **Digital Patient Card with opaque QR code**. |
| **B. Appointment & Smart Queue Management** | Sec 2.3A & 4.2 (p. 4, 7–8) | **Missing (0%)** | None | Missing online & staff-assisted booking, service categorisation, automatic queue number generation, arrival check-in, emergency/vulnerable triage prioritisation, live waiting queue board, consultation start/end timestamps (for waiting-time KPIs), rescheduling/cancellation, and missed-appointment tracking. |
| **C. Maternal, Antenatal & Family Planning** | Sec 2.1(2,4) & 4.3 (p. 2, 8) | **Missing (0%)** | Marketing section copy only | Missing pregnant woman ANC registration, obstetric/pregnancy history, clinical EDD calculator (LMP/ultrasound), ANC schedule & visit observations (BP, weight, fundal height, fetal heart rate, urine/Hb), **rule-based Maternal Risk Monitoring flags**, delivery plan/outcome, postnatal follow-up, missed ANC alerts, and confidential Family Planning records. |
| **D. Child Health & Immunisation** | Sec 4.4 (p. 8–9) | **Missing (0%)** | Marketing section copy only | Missing child registration & caregiver linking, birth record, Nigerian NPI national vaccination schedule engine (BCG, OPV, Penta, PCV, Rota, Measles, Yellow Fever, etc.), vaccine dose/batch administration log, WHO weight/height/MUAC growth & nutrition tracking, upcoming reminders, overdue detection, and **Immunisation Defaulter Tracking** -> CHW task workflow. |
| **E. Disease Management & Chronic Monitoring** | Sec 4.5 (p. 9) | **Missing (0%)** | None | Missing outpatient clinical consultation workspace (SOAP notes, vital signs, ICD-aligned diagnosis coding), disease registers (Malaria, TB, HIV/AIDS confidential care, Hypertension, Diabetes, Respiratory & Diarrhoeal diseases), **Chronic Disease longitudinal BP/glucose trend charts**, adherence tracking, and overdue clinical review alerts. |
| **F. Pharmacy & Smart Inventory** | Sec 4.6 (p. 9–10) | **Missing (0%)** | None | Missing essential drug & vaccine catalogue, categories, supplier registry, batch & expiry tracking, stock receipts, authorized stock adjustments, electronic prescription queue, FEFO drug dispensing, low-stock & near-expiry alerts, consumption reports, and **Predictive Drug Stock-Out estimation**. |
| **G. Laboratory & Diagnostics** | Sec 4.7 (p. 10) | **Missing (0%)** | None | Missing facility diagnostic-capacity feature toggle (not every Okene PHC has a lab), lab test request workflow, specimen/test status tracking, structured result entry with reference ranges, automatic abnormal result flagging & clinician notification, diagnostic history, and external lab referrals. |
| **H. Electronic Referral & Counter-Referral** | Sec 2.2 & 4.8 (p. 4, 10–11) | **Missing (0%)** | None | Missing electronic referral creation (e.g., from Bariki/Agassa/Upogoro PHC to **Reference Hospital, Okene**), urgency & clinical reason summary, printable/QR-verifiable referral slip, referral attendance status tracking, and **counter-referral outcome/feedback loop** updating the patient's PHC EHR. |
| **I. Community Health Management** | Sec 4.9 (p. 11–12) | **Missing (0%)** | None | Missing Okene ward/community & household registration, CHW assignment, outreach scheduling, household visit logging, community screening, health education campaign logs, and **Household Health Coverage Dashboard** (privacy-restricted). |
| **J. Health Education, Multilingual & Feedback** | Sec 2.3G/H, 4.10, 5.5 (p. 5, 12, 15) | **Missing (0%)** | Decorative `MessagePreview` & static `EN` pill | Missing health education knowledgebase, **English & validated Ebira** patient-facing content switcher, SMS/email/in-app notification engine, scheduled remote consultation/messaging workflow, and **Patient Feedback & Service Quality Monitoring** (anonymous option, 6 quality dimensions). |
| **K. Analytics, Reporting & AI Engine** | Sec 5.1, 5.4, 11 (p. 12–15, 25–26) | **Missing (0%)** | None | Missing **Rule-Based Preventive Healthcare Recommendation Engine** (Phase 1) & Scikit-learn readiness pipeline (Phase 2), PHC Operational Performance Dashboard, LGA Supervisor multi-facility view, NHMIS/BHCPF daily/weekly/monthly/quarterly exports, and built-in service-delivery evaluation metrics (waiting time, registration duration, record retrieval latency). |
| **Security, NDPA 2023 & Offline-First PWA** | Sec 5.2, 8 (p. 14, 18–19) | **Partially Implemented (20%)** | Basic auth validation, cookie session refresh, profile RLS trigger | Missing **append-only SHA-256 tamper-evident audit trail**, automatic inactivity logout timer, granular patient consent records, MFA/OTP for privileged roles, PWA manifest/Service Worker, and **encrypted IndexedDB offline visit capture with conflict resolution & remote revocation**. |

---

## 4. Architectural Weaknesses & Required Architectural Decisions

### 4.1 Identified Weaknesses in Current Prototype
1. **Conflated User Profile & Clinical Patient Entity:** `public.profiles` currently requires a `1:1` foreign key to `auth.users(id)`. In real Okene PHC operations, **infants, elderly patients, and walk-in rural patients without smartphones/emails** are registered at the clinic by a Medical Records Officer and must receive an `OKN-PHC-YYYY-NNNNNN` record *without* requiring a self-service login account (and children link to a caregiver's profile). Separating `users` (authenticated accounts) from `patients` (clinical subjects, optionally linked to a portal `user_id` or caregiver `user_id`) is essential.
2. **Incomplete RBAC Taxonomy:** Only 6 roles exist (`healthcare_worker` merges Pharmacists, Lab Staff, Records Officers, and CHWs, violating the HOD's strict separation of duties such as *"a pharmacist should not be able to alter a clinician's diagnosis"* and CHW household scoping). Expanding to all **10 HOD roles** with backend-enforced permissions and `facility_id` scoping is mandatory.
3. **No Facility Entity or Capability Flags:** `profiles.facility_id` is an unconstrained `uuid` with no `facilities` table. As noted on page 3–4 of the HOD guide, Okene PHCs (*Bariki Health Post, Idoma MCH Clinic, Agassa PHC, Upogoro PHC, Okengwe PHC*) have varying service capacities (e.g., whether laboratory or delivery services are available), and *Reference Hospital, Okene* acts as a secondary referral destination.
4. **Unconfigured Cloud Dependency:** `.env.local` is absent, meaning authentication and database actions currently return an `unconfigured` banner locally.
5. **Backend Stack Divergence (Supabase-only vs. HOD's Django + DRF + PostgreSQL + Python Analytics/ML):**
   - Currently, backend logic exists only for authentication (~460 lines in `src/lib/auth/actions.ts`). Zero clinical APIs exist yet.
   - We must decide **now** how to align with the HOD's recommended architecture before writing 11 modules of backend code:

### 4.2 Backend Architecture Options for Confirmation

| Criteria | **Option A (Recommended): HOD-Canonical Modular Stack** — Next.js 16 Frontend + Python Django & DRF Backend + PostgreSQL (Local or Supabase Postgres) | **Option B: Hybrid Supabase + Python Microservice** — Next.js 16 + Supabase Auth/RLS for CRUD + Python Service for AI/Analytics | **Option C: Pure Next.js 16 + Supabase Full-Stack** — TypeScript Route Handlers/Server Actions + Supabase Postgres |
| :--- | :--- | :--- | :--- |
| **HOD Guide Compliance** | **100% Compliant** with Sec 3.1 (Django + DRF + PostgreSQL + Pandas + Scikit-learn) and Sec 14 folder structure (`backend/` modular Django apps + `frontend/`). | **Partial (~70%)** — splits business logic across Next.js TypeScript and Python; harder to defend against Sec 14 rubric. | **Low (~50%)** — omits Django, DRF, Pandas, and Scikit-learn specified in the HOD guide. |
| **Preservation of Existing Work** | **Preserves 100% of UI, pages, components, forms, CSS tokens, and Next.js 16 routing.** Only adapts the small `src/lib/auth/*` layer to call Django REST endpoints (and can still use your Supabase PostgreSQL instance as `DATABASE_URL`!). | Preserves `src/lib/auth/*` and `0001_auth_and_profiles.sql` as-is, but requires active Supabase cloud credentials for all dev/testing. | Preserves `src/lib/auth/*` as-is, but requires rewriting all analytics/ML requirements in TypeScript. |
| **Local Offline Demo Readiness** | **Runs 100% locally offline** for academic defense/demonstrations (via PostgreSQL or local dev DB with deterministic synthetic Okene PHC seed data) *and* supports Docker/Supabase Postgres in production. | Requires internet connection to hosted Supabase unless Dockerized Supabase CLI stack is installed. | Requires internet connection to hosted Supabase unless Dockerized Supabase CLI stack is installed. |
| **OpenAPI / External Interoperability** | Automatic OpenAPI 3.0 / Swagger documentation via `drf-spectacular` (satisfies HOD p. 7 documented API requirement). | Requires manual OpenAPI maintenance across split services. | Requires manual OpenAPI route handlers in Next.js. |

> **Architect's Recommendation:** Adopt **Option A** (preserving `okene-healthconnect/` as the Next.js 16 frontend untouched in visual design, adding the modular `backend/` Django + DRF + Pandas + Scikit-learn service using `uv`, and connecting to PostgreSQL — supporting both a Supabase PostgreSQL connection string and local database execution).

---

## 5. Target Project Directory Structure

Aligned with **HOD Section 14 (pages 27–28)** while preserving the existing `okene-healthconnect/` Next.js 16 workspace:

```text
OKENE HEALTHCONNECT/
├── backend/                          # Python Django + DRF modular backend (Option A)
│   ├── config/                       # Settings, URL routing, WSGI/ASGI, OpenAPI schema
│   ├── authentication/               # Custom User, 10 RBAC roles, Argon2id, JWT/session, MFA
│   ├── facilities/                   # Okene PHCs, wards, service capacity flags, referral targets
│   ├── patients/                     # Patient registry, OKN-PHC IDs, contacts, allergies, QR tokens
│   ├── appointments/                 # Booking, triage priority, automatic queue & waiting times
│   ├── consultations/                # Visits, vital signs, SOAP notes, ICD diagnoses
│   ├── maternal_health/              # ANC registration, EDD, risk threshold flags, PNC, FP
│   ├── child_health/                 # Child-caregiver links, WHO growth & nutrition monitoring
│   ├── immunisation/                 # National vaccine schedule, doses, defaulter tracking -> CHW
│   ├── disease_management/           # Malaria, TB, HIV (restricted), HTN/DM longitudinal trends
│   ├── pharmacy/                     # Drugs, suppliers, FEFO batches, dispensing, stock predictor
│   ├── laboratory/                   # Test catalogue, requests, reference ranges, abnormal alerts
│   ├── referrals/                    # Electronic referrals & counter-referrals (Reference Hospital)
│   ├── community_health/             # Households, CHWs, outreach, coverage dashboard
│   ├── notifications/                # SMS/email gateway adapters, EN/Ebira validated templates
│   ├── recommendations/              # Phase 1 Rule-Based Preventive Engine + Phase 2 Scikit-learn
│   ├── analytics/                    # Operational KPIs, NHMIS reports, evaluation timing metrics
│   └── audit/                        # Append-only SHA-256 hash-chained tamper-evident audit logs
├── okene-healthconnect/              # Existing Next.js 16 + React 19 + Tailwind 4 Frontend (PWA)
│   ├── public/                       # Brand photography, PWA manifest.json, service-worker assets
│   └── src/
│       ├── app/
│       │   ├── (marketing)/          # Preserved landing page + live /centres, /privacy, /terms
│       │   ├── (auth)/               # Preserved login, staff login, patient register, recovery
│       │   └── (protected)/          # Role-scoped clinical & operational workspaces (10 roles)
│       ├── components/               # Preserved brand/home/auth UI + domain workflow components
│       ├── lib/                      # Typed API client, RBAC helpers, IndexedDB offline sync engine
│       └── proxy.ts                  # Next.js 16 server-side route & role guard
├── database/
│   ├── schema/                       # Canonical PostgreSQL DDL & ER specifications
│   ├── seed_data/                    # Clearly-labelled synthetic Okene LGA demonstration dataset
│   └── backups/                      # Encrypted backup & restore scripts
├── documentation/
│   ├── 00_GAP_ANALYSIS_AND_ROADMAP.md
│   ├── requirements/
│   │   └── 01_SOFTWARE_REQUIREMENTS_SPECIFICATION.md
│   ├── diagrams/
│   │   └── 02_UML_AND_SYSTEM_MODELS.md
│   ├── technical_manual/
│   │   └── 03_ARCHITECTURE_DFD_AND_DATABASE_DESIGN.md
│   └── user_manual/                  # Role-by-role PHC staff & patient guides (Stage 10)
├── tests/
│   ├── unit/
│   ├── integration/
│   ├── security/
│   └── performance/
└── docker-compose.yml                # PostgreSQL + Django/Gunicorn + Next.js + Nginx
```

---

## 6. Master 10-Stage Development Checklist & Phased Implementation Roadmap

Following **HOD Section 10 / Section 12 / Section 19**:

- [x] **Pre-Development Audit:** Inspect existing codebase, UI tokens, database migration, and HOD 31-page specification.
- [x] **STAGE 1 — Detailed Software Requirements Specification (SRS):** Functional, non-functional, Okene PHC constraints, 10 RBAC roles, NDPA 2023 rules, and acceptance criteria (`documentation/requirements/01_SOFTWARE_REQUIREMENTS_SPECIFICATION.md`).
- [x] **STAGE 2 — UML System Modelling:** Use-case, activity, sequence, and domain class diagrams (`documentation/diagrams/02_UML_AND_SYSTEM_MODELS.md`).
- [x] **STAGE 3 — System Architecture & Data Flow Diagrams:** 4-tier architecture and Level 0 / Level 1 / Level 2 DFDs (`documentation/technical_manual/03_ARCHITECTURE_DFD_AND_DATABASE_DESIGN.md`).
- [x] **STAGE 4 — Complete Database Schema & SQL/ORM Implementation:**
  - [x] Normalized 28+ table relational schema blueprint & ERD (`03_ARCHITECTURE_DFD_AND_DATABASE_DESIGN.md`).
  - [x] Canonical PostgreSQL DDL (`database/schema/0001_complete_phc_schema.sql`), Django ORM migrations across all 17 HOD Section 14 modular apps, immutable tamper-evident audit ledger, and synthetic Okene LGA seed dataset (`seed_okene_demo`).
- [x] **STAGE 5 — UI/UX Workflow Design & Interactive Component System:** Preserve pink/warm brand system; built shared `WorkspaceHeader` role navigation, 15-minute `InactivityGuard`, printable QR card system, and clinical EHR panels.
- [x] **STAGE 6 & STAGE 7 — Progressive Vertical-Slice Backend API + Frontend Module Integration:**
  - [x] **Slice 1 (Foundation — RBAC, Facilities & Audit):** All 10 roles, Argon2id authentication, facility-scoped permissions, live database-connected Okene PHC directory (`/centres`), NDPA 2023 Privacy/Terms (`/privacy`, `/terms`), SHA-256 tamper-evident audit logging & verification, automatic inactivity logout, and database-connected 10-role workspaces.
  - [x] **Slice 2 (Core Phase 1A — Patient Management & QR Digital Cards):** Walk-in & self registration, `OKN-PHC-YYYY-NNNNNN` ID generation, fuzzy duplicate detection with human verification, allergies/medical history (with sensitive-record isolation), role-scoped longitudinal EHR, workflow latency telemetry, and printable ISO-18004 SVG QR patient card generator/scanner.
  - [x] **Slice 3 (Core Phase 1B — Smart Appointments, Triage & Queue):** Online & staff-assisted booking, facility capability gating, triage priority queue ordering (`emergency` → `vulnerable` → `scheduled` → `walk_in`), automatic queue token generation, privacy-safe public waiting-room board (`/waiting-room`), check-in/consultation start/end waiting-time tracking, rescheduling/cancellation, and automated missed-appointment CHW follow-up + preventive alert sweeps.
  - [x] **Slice 4 (Core Phase 1C — Outpatient Consultations & Disease Management):** Vital signs capture with threshold abnormal flagging, clinical consultation & prescribing workspace, Malaria/TB/HIV/Respiratory/Diarrhoeal/HTN/DM registers, longitudinal BP & blood glucose trend charts, adherence tracking, and sensitive-record RBAC locks.
  - [x] **Slice 5 (Core Phase 1D — Maternal, ANC, PNC & Family Planning):** Pregnancy registration with Naegele EDD calculation, ANC observation flow, configurable Maternal Risk Monitoring alerts, capability-gated delivery recording, postnatal follow-up, and restricted confidential Family Planning records.
  - [x] **Slice 6 (Core Phase 1E — Child Health & Immunisation Defaulter Tracking):** Caregiver-linked child registration, auto-generated Nigerian NPI vaccination schedule, MUAC acute malnutrition screening, batch-tracked vaccine administration, overdue immunisation sweep, caregiver SMS reminders, and CHW defaulter follow-up resolution loop.
  - [x] **Slice 7 (Core Phase 1F — Pharmacy, FEFO Inventory & Dispensing):** Drug & supplier catalogue, batch/expiry tracking, strict FEFO prescription dispensing (blocking expired batches), PHC Admin-authorised stock adjustments, low-stock/near-expiry alerts, and rolling 30-day predictive stock-out estimates.
  - [x] **Slice 8 (Enhanced Phase 2A — Electronic Referrals & Laboratory):** Facility-capability-gated Lab requests/results/abnormal flags + Electronic Referral & Counter-Referral loop with Reference Hospital, Okene.
  - [x] **Slice 9 (Enhanced Phase 2B — Community Health, Education, EN/Ebira & Feedback):** Household registry, outreach & visit logs, coverage dashboard, SMS/email notification service, validated English/Ebira health education, and anonymous Patient Feedback survey.
  - [x] **Slice 10 (Enhanced Phase 2C — Offline-First PWA):** PWA manifest, Service Worker, encrypted IndexedDB clinical capture, re-authenticated sync queue, conflict resolution UI, and remote device revocation.
- [x] **STAGE 8 — AI Recommendation & Operational Analytics Engine:**
  - [x] Configurable clinician-approved Rule-Based Preventive Recommendation Engine (ANC, Immunisation, HTN/DM, Chronic adherence, Missed appointments).
  - [x] Predictive Drug Stock-Out consumption estimator & gated Scikit-learn predictive pipeline (evaluated on Recall, Calibration, ROC-AUC, F1).
  - [x] PHC Operational Performance & LGA Supervisor Dashboards + NHMIS daily/weekly/monthly/quarterly report exports.
- [x] **STAGE 9 — Security Hardening, Integration & Performance Testing:** RBAC penetration tests, cross-facility isolation tests, audit hash verification tests, and automated latency/concurrency benchmarks (HOD Section 11.1–11.2).
- [x] **STAGE 10 — Pilot Deployment Packaging & Evaluation Framework:** `docker-compose.yml`, Nginx TLS config, user/admin manuals, and statistical before/after evaluation harness (paired *t*-test / Mann–Whitney *U* / Chi-square scripts per HOD Section 11.4).
