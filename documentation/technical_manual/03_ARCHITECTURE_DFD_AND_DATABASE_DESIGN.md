# System Architecture, Data Flow Diagrams & Normalized Database Design
## Enhanced Primary Healthcare Service Delivery System (*Okene HealthConnect*)

**Document ID:** OHC-ARCH-DB-2026-V1.0  
**Development Stages:** Stage 3 (Architecture & DFDs) & Stage 4 Blueprint (Normalized Relational Schema)  
**Target RDBMS:** PostgreSQL 15+

---

## 1. Four-Layer Modular System Architecture (HOD Section 3, Page 6)

The system implements a clean, decoupled **four-layer service-oriented architecture** ensuring that clinical business rules, RBAC enforcement, offline synchronisation, and external integrations never leak into presentation components:

```mermaid
flowchart TB
  subgraph L1["1. USER INTERFACE LAYER (Next.js 16 React 19 PWA + Encrypted IndexedDB)"]
    UI_PUB["Public Portal & Okene PHC Directory (/ , /centres)"]
    UI_PAT["Patient & Caregiver Portal (QR Card, Appointments, EN/Ebira Education, Feedback)"]
    UI_CLN["Clinical & Nursing Workspaces (Triage Queue, EHR, ANC/PNC, Child/NPI, Lab, Pharmacy)"]
    UI_CHW["Community Health Worker Mobile Workspace (Households, Outreach, Defaulter Tasks)"]
    UI_ADM["PHC Admin & LGA Supervisor Dashboards (KPIs, Stock Alerts, NHMIS Reports, Audit Viewer)"]
    OFF_SW["Service Worker + AES-GCM Encrypted IndexedDB Offline Capture & Sync Queue"]
  end

  subgraph L2["2. APPLICATION & BUSINESS LOGIC LAYER (Modular REST API + Clinical Governance)"]
    API_GW["REST API Gateway, Rate Limiter, Input Validation & OpenAPI 3.0 Schema"]
    MOD_AUTH["Authentication, Argon2id, Session/JWT & 10-Role Facility-Scoped RBAC"]
    MOD_PAT["Patient Registry, Duplicate Detector & Opaque QR Token Service"]
    MOD_APT["Smart Appointment, Triage Priority & Waiting-Time Queue Engine"]
    MOD_CLN["Consultations, Maternal/ANC Risk Rules, Child Growth & Immunisation Defaulters"]
    MOD_SUP["Pharmacy FEFO Inventory, Stock Predictor, Laboratory & Electronic Referrals"]
    MOD_COM["Community Households, Multilingual Notification Engine & Rule/ML Recommendations"]
  end

  subgraph L3["3. DATA MANAGEMENT LAYER (PostgreSQL + Tamper-Evident Audit + Backups)"]
    PG[("PostgreSQL Normalized Relational Database (30+ Tables, Constraints & Indexes)")]
    ENC_DOC[("Encrypted Clinical Attachments & Generated PDF Referrals/Cards")]
    AUDIT_CHAIN[("Append-Only SHA-256 Hash-Chained Audit Log Store")]
    BACKUP[("Automated Encrypted Database Backups & Recovery Snapshots")]
  end

  subgraph L4["4. EXTERNAL INTEGRATION LAYER"]
    EXT_SMS["SMS & Email Gateway (Termii / Africa's Talking / SMTP Adapters)"]
    EXT_REF["Reference Hospital, Okene (Referral & Counter-Referral Coordination)"]
    EXT_NHMIS["NHMIS / State Health Information & BHCPF Reporting Exports"]
  end

  L1 <-->|"HTTPS / JSON REST API"| L2
  L2 <-->|"Transactional SQL / ORM"| L3
  L2 <-->|"Webhook / REST / CSV-JSON Export"| L4
```

---

## 2. Data Flow Diagrams (DFDs)

### 2.1 Context Diagram (DFD Level 0)
```mermaid
flowchart LR
  Patient["Patient / Caregiver"]
  Staff["PHC Clinical & Records Staff"]
  CHW["Community Health Worker"]
  RefHosp["Reference Hospital, Okene"]
  Supervisor["PHC Admin / LGA Supervisor"]
  SMS["SMS & Email Gateway"]

  SYS(("0.0 Okene HealthConnect PHC-SDS"))

  Patient -- "Registration, Booking, Feedback" --> SYS
  SYS -- "QR Card, Queue Status, EN/Ebira Reminders" --> Patient

  Staff -- "Vitals, Consultations, ANC, Vaccines, Dispensing, Lab Results" --> SYS
  SYS -- "Longitudinal EHR, Allergy/Risk Alerts, FEFO Batches" --> Staff

  CHW -- "Household Registrations, Outreach & Defaulter Outcomes" --> SYS
  SYS -- "Ward Defaulter Tasks & Coverage Indicators" --> CHW

  SYS -- "Electronic Referral Document" --> RefHosp
  RefHosp -- "Counter-Referral Clinical Outcome" --> SYS

  SYS -- "Operational KPIs, Stock-Out Alerts & NHMIS Reports" --> Supervisor
  SYS -- "Outbound Reminder & Alert Payloads" --> SMS
```

### 2.2 System Process Data Flow Diagram (DFD Level 1)
```mermaid
flowchart TD
  PAT["Patient / Caregiver"]
  REC["Records Officer"]
  CLN["Clinician / Nurse / Midwife"]
  PHM["Pharmacist / Lab Staff"]
  CHW["Community Health Worker"]
  ADM["PHC Admin / LGA Supervisor"]

  P1(["1.0 Auth, RBAC & Audit"])
  P2(["2.0 Patient Registry & QR EHR"])
  P3(["3.0 Smart Queue & Appointments"])
  P4(["4.0 Clinical, Maternal & Child Care"])
  P5(["5.0 Pharmacy, Lab & Referrals"])
  P6(["6.0 Community Outreach & Notifications"])
  P7(["7.0 Preventive AI & Operational Analytics"])

  D1[("D1: Users, Roles & Facilities")]
  D2[("D2: Patients & Longitudinal EHR")]
  D3[("D3: Appointments & Queue")]
  D4[("D4: ANC, Immunisation & Visits")]
  D5[("D5: Drugs, Batches, Labs & Referrals")]
  D6[("D6: Households, Alerts & Notifications")]
  D7[("D7: SHA-256 Audit Logs")]

  PAT & REC & CLN & PHM & CHW & ADM --> P1
  P1 <--> D1
  P1 --> D7

  REC --> P2
  P2 <--> D2
  P2 --> D7

  PAT & REC --> P3
  P3 <--> D3
  P3 --> D2

  CLN --> P4
  P4 <--> D4
  P4 <--> D2
  P4 --> D7

  CLN & PHM --> P5
  P5 <--> D5
  P5 --> D2
  P5 --> D7

  CHW --> P6
  P6 <--> D6
  P4 & P3 --> P7
  D2 & D4 & D5 --> P7
  P7 --> D6
  P7 --> ADM
  P6 --> PAT
```

---

## 3. Normalized Relational Database Design (Stage 4 Blueprint)

### 3.1 Normalization & Integrity Principles
- **Third Normal Form (3NF):** Zero duplication of patient demographics across visits, ANC records, immunisations, prescriptions, lab results, or referrals. Every clinical event references `patients.id` (and `visits.id` + `facilities.id`).
- **Separation of Portal Accounts (`users`) and Clinical Subjects (`patients`):** Walk-in patients, newborns, and elderly citizens without phones/emails exist cleanly in `patients` with an optional nullable `portal_user_id` and many-to-many `patient_caregivers` links.
- **UUID Primary Keys + Human-Readable Codes:** `uuid` primary keys prevent ID enumeration and enable collision-free offline PWA record creation (`client_generated_uuid`), paired with sequential human-friendly identifiers (`OKN-PHC-2026-000001`, `REF-OKN-2026-00042`).
- **Strict Referential & Domain Constraints:** Foreign keys with explicit `ON DELETE RESTRICT` on clinical history (medical records are never hard-deleted), `CHECK` constraints on vital sign ranges and non-negative batch quantities, and composite indexes on `(facility_id, status, scheduled_for)`.

### 3.2 High-Level Entity-Relationship Diagram (ERD)
```mermaid
erDiagram
  FACILITIES ||--o{ USERS : "assigns_staff"
  FACILITIES ||--o{ APPOINTMENTS : "schedules"
  FACILITIES ||--o{ VISITS : "delivers"
  FACILITIES ||--o{ INVENTORY_BATCHES : "stocks"
  FACILITIES ||--o{ COMMUNITY_OUTREACHES : "conducts"

  ROLES ||--o{ USERS : "governs"
  USERS ||--o{ AUDIT_LOGS : "records_actor"
  USERS ||--o| PATIENTS : "optional_portal_account"

  PATIENTS ||--o{ PATIENT_CONTACTS : "has"
  PATIENTS ||--o{ PATIENT_CONSENTS : "grants"
  PATIENTS ||--o{ ALLERGIES : "has"
  PATIENTS ||--o{ MEDICAL_HISTORIES : "documents"
  PATIENTS ||--o{ APPOINTMENTS : "books"
  PATIENTS ||--o{ VISITS : "attends"
  PATIENTS ||--o{ ANC_EPISODES : "enrols"
  PATIENTS ||--o{ IMMUNISATION_RECORDS : "receives"
  PATIENTS ||--o{ GROWTH_MEASUREMENTS : "tracks"
  PATIENTS ||--o{ LAB_REQUESTS : "undergoes"
  PATIENTS ||--o{ REFERRALS : "transferred_via"
  PATIENTS ||--o{ FOLLOW_UP_TASKS : "requires"
  PATIENTS ||--o{ PREVENTIVE_ALERTS : "flags"
  PATIENTS ||--o{ NOTIFICATIONS : "receives"

  HOUSEHOLDS ||--o{ PATIENTS : "resides_in"
  HOUSEHOLDS ||--o{ HOUSEHOLD_VISITS : "visited_via"

  VISITS ||--o{ VITAL_SIGNS : "captures"
  VISITS ||--o{ DIAGNOSES : "establishes"
  VISITS ||--o{ PRESCRIPTIONS : "orders"
  VISITS ||--o| ANC_VISITS : "documents_anc"

  ANC_EPISODES ||--o{ ANC_VISITS : "comprises"
  ANC_EPISODES ||--o{ POSTNATAL_VISITS : "continues_to"

  DRUGS ||--o{ INVENTORY_BATCHES : "batched_as"
  SUPPLIERS ||--o{ INVENTORY_BATCHES : "supplies"
  PRESCRIPTIONS ||--o{ PRESCRIPTION_ITEMS : "contains"
  PRESCRIPTION_ITEMS ||--o{ DISPENSING_RECORDS : "fulfilled_by"
  INVENTORY_BATCHES ||--o{ DISPENSING_RECORDS : "deducts_from"

  LAB_REQUESTS ||--o| LAB_RESULTS : "yields"
  REFERRALS ||--o| COUNTER_REFERRALS : "closed_by"
```

### 3.3 Complete Canonical Table Catalogue (32 Normalized Tables)

| # | Table Name | Primary Key | Key Foreign Keys & Attributes | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| 1 | `facilities` | `id (uuid)` | `code (unique)`, `name`, `ward`, `lga ('Okene')`, `facility_tier ('phc'\|'mch'\|'health_post'\|'referral_hospital')`, `has_laboratory`, `has_delivery_services`, `has_pharmacy`, `address`, `operating_hours`, `is_active` | Okene PHCs + Reference Hospital capability registry |
| 2 | `roles` | `id (uuid)` | `code (unique: 10 HOD roles)`, `name`, `permissions (jsonb)` | Authoritative RBAC role & permission catalogue |
| 3 | `users` | `id (uuid)` | `role_id -> roles`, `facility_id -> facilities (nullable for patient/LGA/sysadmin)`, `email`, `phone`, `password_hash`, `first_name`, `last_name`, `assigned_ward`, `can_access_sensitive_clinical`, `mfa_enabled`, `is_active` | Staff, supervisor, and patient portal authentication accounts |
| 4 | `households` | `id (uuid)` | `household_code (unique)`, `ward`, `community`, `address_landmark`, `registered_by -> users`, `facility_id -> facilities`, `water_sanitation_notes` | Community health household registry (Module I) |
| 5 | `patients` | `id (uuid)` | `patient_number (unique: OKN-PHC-YYYY-NNNNNN)`, `qr_token (unique uuid)`, `portal_user_id -> users (nullable)`, `primary_facility_id -> facilities`, `household_id -> households (nullable)`, `first_name`, `middle_name`, `last_name`, `date_of_birth`, `dob_estimated`, `sex`, `phone`, `ward`, `address`, `blood_group`, `genotype`, `preferred_language ('en'\|'ebira')`, `bhcpf_number` | Master longitudinal patient identity (Module A) |
| 6 | `patient_contacts` | `id (uuid)` | `patient_id -> patients`, `contact_type ('next_of_kin'\|'emergency'\|'caregiver')`, `caregiver_user_id -> users (nullable)`, `full_name`, `relationship`, `phone`, `address`, `is_primary` | Next-of-kin, emergency contacts & child-caregiver associations |
| 7 | `patient_consents` | `id (uuid)` | `patient_id -> patients`, `consent_type ('clinical_care'\|'sms_reminders'\|'data_sharing_referral')`, `granted (bool)`, `recorded_by -> users`, `granted_at`, `revoked_at` | NDPA 2023 explicit informed consent ledger |
| 8 | `allergies` | `id (uuid)` | `patient_id -> patients`, `allergen`, `category ('drug'\|'food'\|'environmental')`, `severity ('mild'\|'moderate'\|'severe'\|'life_threatening')`, `reaction`, `recorded_by -> users`, `is_active` | Clinical allergy banner alerts |
| 9 | `medical_histories` | `id (uuid)` | `patient_id -> patients`, `condition_name`, `history_type ('chronic'\|'surgical'\|'family'\|'obstetric')`, `onset_date`, `status ('active'\|'resolved')`, `sensitivity_level ('standard'\|'restricted')`, `notes` | Structured medical history & chronic disease enrolment |
| 10 | `service_catalogues` | `id (uuid)` | `code (unique)`, `name`, `department`, `default_duration_mins`, `requires_capability_flag` | Standardized PHC services for booking & NHMIS |
| 11 | `appointments` | `id (uuid)` | `patient_id -> patients`, `facility_id -> facilities`, `service_id -> service_catalogues`, `scheduled_date`, `scheduled_time`, `priority_tier ('emergency'\|'vulnerable'\|'scheduled'\|'walk_in')`, `queue_token`, `queue_position`, `status ('scheduled'\|'checked_in'\|'in_consultation'\|'completed'\|'cancelled'\|'missed'\|'rescheduled')`, `checked_in_at`, `booked_by -> users` | Appointments, automatic queue numbers & arrival timestamps (Module B) |
| 12 | `visits` | `id (uuid)` | `patient_id -> patients`, `facility_id -> facilities`, `appointment_id -> appointments (nullable)`, `attending_staff_id -> users`, `visit_type ('outpatient'\|'anc'\|'pnc'\|'immunisation'\|'family_planning'\|'chronic_review'\|'emergency'\|'telehealth')`, `sensitivity_level`, `chief_complaint`, `clinical_notes`, `treatment_plan`, `consultation_started_at`, `consultation_ended_at`, `offline_client_id (unique nullable)` | Clinical encounter envelope & waiting/consultation time source |
| 13 | `vital_signs` | `id (uuid)` | `visit_id -> visits`, `patient_id -> patients`, `recorded_by -> users`, `systolic_bp`, `diastolic_bp`, `temperature_c`, `pulse_bpm`, `respiratory_rate`, `spo2_pct`, `weight_kg`, `height_cm`, `muac_cm`, `blood_glucose_mmol`, `glucose_type ('fasting'\|'random')`, `recorded_at` | Outpatient, chronic NCD, and triage vital signs |
| 14 | `diagnoses` | `id (uuid)` | `visit_id -> visits`, `patient_id -> patients`, `diagnosed_by -> users`, `icd_code`, `disease_group ('malaria'\|'tuberculosis'\|'hiv_related'\|'hypertension'\|'diabetes'\|'respiratory'\|'diarrhoeal'\|'maternal'\|'other')`, `diagnosis_type ('provisional'\|'confirmed')`, `description`, `follow_up_due_date`, `adherence_status` | Disease management & epidemiological surveillance (Module E) |
| 15 | `anc_episodes` | `id (uuid)` | `patient_id -> patients`, `facility_id -> facilities`, `gravida`, `para`, `lmp_date`, `edd_date`, `edd_method ('lmp'\|'ultrasound')`, `risk_level ('low'\|'moderate'\|'high')`, `delivery_plan_facility_id -> facilities`, `status ('active'\|'delivered'\|'transferred'\|'closed')`, `delivery_date`, `delivery_outcome` | Pregnancy episode & delivery planning (Module C) |
| 16 | `anc_visits` | `id (uuid)` | `anc_episode_id -> anc_episodes`, `visit_id -> visits`, `contact_number (1..8+)`, `gestational_weeks`, `fundal_height_cm`, `fetal_heart_rate`, `fetal_presentation`, `urine_protein`, `urine_glucose`, `haemoglobin_g_dl`, `iptp_dose`, `tt_dose`, `iron_folate_given`, `itn_given`, `next_anc_date`, `risk_flags (jsonb)` | Antenatal clinical observations & risk flags |
| 17 | `postnatal_visits` | `id (uuid)` | `anc_episode_id -> anc_episodes`, `mother_patient_id -> patients`, `newborn_patient_id -> patients (nullable)`, `visit_id -> visits`, `timing ('24h'\|'day_3'\|'day_7_14'\|'week_6')`, `maternal_wellbeing`, `breastfeeding_status`, `cord_care_status`, `next_visit_date` | Postnatal maternal & newborn follow-up |
| 18 | `family_planning_records` | `id (uuid)` | `patient_id -> patients`, `visit_id -> visits`, `counselling_provided`, `method_selected`, `is_new_acceptor`, `next_resupply_date`, `sensitivity_level ('restricted')` | Confidential family planning & reproductive health |
| 19 | `vaccine_schedules` | `id (uuid)` | `vaccine_code (unique)`, `vaccine_name`, `dose_number`, `recommended_age_days`, `route`, `target_disease`, `is_active` | Configurable Nigerian NPI national schedule catalogue |
| 20 | `immunisation_records` | `id (uuid)` | `patient_id -> patients`, `schedule_id -> vaccine_schedules`, `facility_id -> facilities (nullable until given)`, `inventory_batch_id -> inventory_batches (nullable)`, `due_date`, `date_administered`, `administered_by -> users`, `status ('scheduled'\|'administered'\|'overdue'\|'contraindicated')`, `aefi_notes` | Child vaccination history & overdue defaulter engine (Module D) |
| 21 | `growth_measurements` | `id (uuid)` | `patient_id -> patients`, `visit_id -> visits (nullable)`, `age_months`, `weight_kg`, `height_cm`, `head_circumference_cm`, `muac_cm`, `nutrition_status ('normal'\|'mam'\|'sam'\|'overweight')`, `exclusive_breastfeeding`, `recorded_at` | Child growth & nutrition surveillance |
| 22 | `drugs` | `id (uuid)` | `code (unique)`, `generic_name`, `brand_name`, `category ('antimalarial'\|'antibiotic'\|'antihypertensive'\|'antidiabetic'\|'maternal_supplement'\|'vaccine'\|'analgesic'\|'consumable')`, `dosage_form`, `strength`, `unit`, `reorder_level`, `is_essential` | Essential medicines & vaccine master catalogue (Module F) |
| 23 | `suppliers` | `id (uuid)` | `name`, `supplier_type ('state_cms'\|'bhcpf'\|'partner_ngo'\|'approved_vendor')`, `contact_person`, `phone`, `email`, `address` | Approved drug & medical supply sources |
| 24 | `inventory_batches` | `id (uuid)` | `facility_id -> facilities`, `drug_id -> drugs`, `supplier_id -> suppliers`, `batch_number`, `quantity_received`, `quantity_on_hand (CHECK >= 0)`, `expiry_date`, `received_date`, `received_by -> users` | Batch-level FEFO stock & expiry tracking |
| 25 | `stock_transactions` | `id (uuid)` | `inventory_batch_id -> inventory_batches`, `transaction_type ('receipt'\|'dispense'\|'adjustment'\|'expired_writeoff'\|'transfer')`, `quantity_delta`, `reason`, `performed_by -> users`, `authorised_by -> users (nullable)`, `created_at` | Auditable ledger for stock consumption & adjustments |
| 26 | `prescriptions` & `prescription_items` | `id (uuid)` | `visit_id -> visits`, `patient_id -> patients`, `prescribed_by -> users`, `status ('pending'\|'partially_dispensed'\|'dispensed'\|'cancelled')`; items: `drug_id -> drugs`, `dosage`, `frequency`, `duration_days`, `quantity_prescribed`, `quantity_dispensed` | Clinical orders linked to pharmacy dispensing (`dispensing_records`) |
| 27 | `lab_requests` & `lab_results` | `id (uuid)` | `visit_id -> visits`, `patient_id -> patients`, `facility_id -> facilities`, `test_code`, `test_name`, `status ('requested'\|'sample_collected'\|'completed'\|'referred_external')`, `external_lab_name`; results: `result_value`, `unit`, `reference_range`, `is_abnormal`, `verified_by -> users` | Diagnostic orders, reference ranges & abnormal result alerts (Module G) |
| 28 | `referrals` & `counter_referrals` | `id (uuid)` | `referral_number (unique)`, `patient_id -> patients`, `visit_id -> visits`, `source_facility_id -> facilities`, `destination_facility_id -> facilities`, `urgency`, `reason`, `clinical_summary`, `status ('issued'\|'attended'\|'completed'\|'did_not_attend')`; counter: `outcome_summary`, `final_diagnosis`, `follow_up_instructions`, `recorded_at` | Bidirectional electronic referral with Reference Hospital, Okene (Module H) |
| 29 | `community_outreaches` & `household_visits` | `id (uuid)` | `facility_id -> facilities`, `chw_id -> users`, `ward`, `activity_type ('outreach'\|'screening'\|'education_campaign')`, `activity_date`, `attendees_count`, `summary`; household_visits: `household_id -> households`, `findings`, `referrals_made` | Community health outreach & household surveillance (Module I) |
| 30 | `follow_up_tasks` & `preventive_alerts` | `id (uuid)` | `patient_id -> patients`, `facility_id -> facilities`, `assigned_to -> users (CHW/Nurse/Clinician)`, `rule_code`, `category ('missed_appointment'\|'immunisation_defaulter'\|'anc_risk'\|'chronic_bp_glucose'\|'referral_followup')`, `severity`, `recommendation_text`, `due_date`, `status ('open'\|'in_progress'\|'resolved'\|'dismissed_by_clinician')`, `outcome_notes` | Rule-based AI recommendations & CHW defaulter workflow (Modules D, E, K) |
| 31 | `health_education_articles`, `notifications` & `patient_feedback` | `id (uuid)` | Articles: `slug`, `topic`, `title_en`, `body_en`, `title_ebira`, `body_ebira`, `ebira_validated_by`; Notifications: `patient_id`, `channel ('sms'\|'email'\|'in_app')`, `language`, `delivery_status`; Feedback: `facility_id`, `is_anonymous`, `waiting_time_rating (1..5)`, `staff_rating`, `medicine_rating`, `cleanliness_rating`, `accessibility_rating`, `overall_rating`, `comments` | Multilingual communication & service quality monitoring (Modules J, 5.5) |
| 32 | `audit_logs` & `workflow_timings` | `id (uuid)` | Audit: `actor_user_id -> users`, `actor_role`, `facility_id`, `action`, `entity_type`, `entity_id`, `metadata (jsonb)`, `ip_address`, `user_agent`, `prev_hash`, `record_hash (sha256)`, `created_at` (append-only trigger blocking UPDATE/DELETE); Timings: `metric_type`, `duration_ms`, `facility_id` | Tamper-evident security audit trail & Section 11 performance benchmarks |
