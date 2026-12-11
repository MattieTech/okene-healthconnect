# Software Requirements Specification (SRS)
## Enhanced Primary Healthcare Service Delivery System (*Okene HealthConnect*)

**Document ID:** OHC-SRS-2026-V1.0  
**Development Stage:** Stage 1 (HOD Methodology)  
**Standard Alignment:** IEEE 830 / ISO/IEC/IEEE 29148, Nigeria Data Protection Act (NDPA) 2023, National Health Act 2014, BHCPF & NHMIS Operational Guidelines  
**Geographical Scope:** Primary Healthcare Centres (PHCs) in Okene Local Government Area, Kogi State, Nigeria

---

## 1. Introduction

### 1.1 Purpose
This Software Requirements Specification (SRS) defines the complete functional, non-functional, clinical-safety, security, regulatory, and operational evaluation requirements for **Okene HealthConnect** — an intelligent, integrated, offline-capable Primary Healthcare Management and Service Delivery System (PHC-SDS) engineered for Primary Healthcare Centres in Okene LGA, Kogi State.

### 1.2 Operational Context & Pilot Facilities in Okene LGA
In accordance with Section 2.2 of the HOD Development Guide (referencing the 2025 HOPE-PHC programme operations annex and Kogi State healthcare directory), the system is architected for multi-facility deployment with per-facility service-capability configuration across Okene LGA:

| Facility Name | Ward / Community | Facility Tier | Configurable Service Profile |
| :--- | :--- | :--- | :--- |
| **Bariki Health Post / Centre** | Bariki | Primary (Health Post / PHC) | Outpatient, Immunisation, Basic ANC, Essential Drugs, Community Outreach |
| **Idoma Maternal and Child Health Clinic** | Obehira-Uvete | Primary (MCH Specialist PHC) | ANC, Delivery, Postnatal, Family Planning, Child Growth & Immunisation, Pharmacy |
| **Agassa Primary Health Centre** | Okene Eba / Agassa | Primary (Comprehensive PHC) | Outpatient, ANC/PNC, Immunisation, Basic Lab, Pharmacy, Chronic Care, Outreach |
| **Upogoro Primary Health Centre** | Upogoro Odenku | Primary (Comprehensive PHC) | Outpatient, ANC/PNC, Immunisation, Pharmacy, Disease Management, Outreach |
| **Okengwe Primary Health Centre** | Abuga Ozuja | Primary (Comprehensive PHC) | General Medical, MCH, Immunisation, Family Planning, HIV/TB, Nutrition, NCDs *(subject to facility capability flags)* |
| **Reference Hospital, Okene** | Okene Central | Secondary / Tertiary Referral | **Receiving Referral & Counter-Referral Partner Facility** (external/higher-level care) |

> **Architectural Rule (BR-FAC-01):** Individual PHCs in Okene differ in staffing, diagnostic equipment, and maternity capacity. Every clinical module (e.g., Laboratory, Delivery Room, HIV/TB Specialist Clinic) SHALL be controlled by per-facility capability flags (`has_laboratory`, `has_delivery_services`, `has_pharmacy`, `has_telehealth`) rather than assumed globally available.

### 1.3 Core System Objectives & Six Pillars
1. **Patient-Centred Care:** Unified longitudinal electronic health record (`OKN-PHC-YYYY-NNNNNN`) and opaque QR digital patient card.
2. **Preventive Healthcare:** Maternal/ANC risk monitoring, child growth/immunisation defaulter tracking, and chronic NCD longitudinal tracking.
3. **Intelligent Healthcare:** Clinician-governed rule-based preventive recommendations (Phase 1) with an extensible Scikit-learn predictive pipeline (Phase 2).
4. **Resource Optimisation:** Triage-aware smart appointment/queue management, FEFO batch inventory, predictive stock-out alerts, and bidirectional electronic referrals.
5. **Secure & Resilient Healthcare:** Backend-enforced 10-role RBAC, facility isolation, tamper-evident SHA-256 audit trails, NDPA 2023 compliance, and encrypted offline-first PWA sync.
6. **Evidence-Based Management:** Real-time operational KPIs, NHMIS-compatible reporting, and measurable service-delivery evaluation benchmarks.

---

## 2. User Roles & Role-Based Access Control (RBAC) Matrix

Permissions SHALL be strictly enforced on the backend API and database access layers, scoped by **Role** and **Assigned Facility (`facility_id`)**:

| Role Code | Official Role Name | Scope | Core Authorised Capabilities & Restrictions |
| :--- | :--- | :--- | :--- |
| `system_admin` | **System Administrator** | System-wide | System configuration, facility onboarding, staff account provisioning, RBAC assignment, security monitoring, backup/audit verification. *No clinical diagnosis authoring.* |
| `phc_admin` | **PHC Administrator** | Single Facility | Facility service hours/capacity flags, staff roster, queue supervision, operational performance dashboard, stock-adjustment authorisation, patient feedback & NHMIS reports. |
| `clinician` | **Medical Officer / Clinician** | Single Facility (+ Referral view) | Outpatient consultations, vital signs, diagnoses, prescriptions, chronic disease plans, lab requests/reviews, maternal risk review, electronic referrals, preventive alert approval. |
| `nurse_midwife` | **Nurse / Midwife** | Single Facility | Triage & vitals, ANC registration & pregnancy monitoring, EDD/risk flagging, delivery & postnatal records, family planning, child registration, growth monitoring, immunisation administration. |
| `chw` | **Community Health Worker** | Ward / Assigned Communities | Household registration, outreach scheduling, household visits, community screening, health education campaigns, assigned immunisation/ANC defaulter follow-up tasks. *Restricted from full clinical EHR.* |
| `pharmacist` | **Pharmacist / Drug Dispenser** | Single Facility | Drug & supplier registry, batch stock receipts, FEFO prescription dispensing, expiry/low-stock monitoring, stock adjustment requests, consumption reports. *Cannot view/edit clinical notes or diagnoses.* |
| `lab_personnel` | **Laboratory Personnel** | Single Facility | View assigned lab test requests, update specimen/test status, record diagnostic results against reference ranges, trigger abnormal result notifications, log external lab referrals. |
| `records_officer` | **Medical Records Officer** | Single Facility | Walk-in patient registration, duplicate-record human verification, QR patient card issuance, appointment booking, arrival check-in, queue coordination. *Cannot alter clinical diagnoses/prescriptions.* |
| `patient` | **Patient / Caregiver** | Own + Linked Dependents | View personal/child longitudinal summary, QR card, upcoming appointments & queue position, book/reschedule appointments, view prescriptions/immunisation schedule, read EN/Ebira health education, submit feedback. |
| `lga_supervisor` | **LGA Health Supervisor** | Okene LGA (Aggregated) | Read-only aggregated multi-facility operational analytics, stock-out incidents, immunisation/ANC coverage, disease surveillance, and referral completion metrics. *De-identified by default.* |

> **Sensitive Record Rule (BR-SEC-01):** Records flagged `sensitivity_level = 'restricted'` (e.g., HIV/AIDS services, confidential reproductive/family planning consultations) SHALL require explicit `can_access_sensitive_clinical` permission + break-glass/purpose logging in the tamper-evident audit trail.

---

## 3. Functional Requirements & Business Rules

### 3.1 Module A: Patient Registration & Unified Electronic Health Records (EHR)
- **FR-PAT-01 (Registration):** Support both staff-assisted walk-in registration (without requiring patient email/password) and self-service patient portal registration linked upon clinic verification.
- **FR-PAT-02 (Unique Okene Patient ID):** Automatically generate an immutable sequential identifier formatted as `OKN-PHC-YYYY-NNNNNN` (e.g., `OKN-PHC-2026-000001`).
- **FR-PAT-03 (Biodata & Contacts):** Capture full name, date of birth (or estimated birth year flag for elderly rural patients), sex, phone number (normalised to Nigerian E.164 `+234...`), residential address, Okene ward/community, preferred language (`en` / `ebira`), next-of-kin/emergency contacts, and NHIA/BHCPF enrolment status where applicable.
- **FR-PAT-04 (Duplicate Detection):** Prior to committing a new patient record, compute deterministic and fuzzy candidate matches across `(normalized_name, date_of_birth, phone_number)`. **Business Rule BR-PAT-01:** The system SHALL flag potential duplicates for human verification and SHALL NEVER auto-merge patient records silently.
- **FR-PAT-05 (Clinical Baseline & Longitudinal EHR):** Maintain structured allergies (severity, allergen, reaction), pre-existing chronic conditions, blood group/genotype, and a unified chronological timeline of visits, vitals, diagnoses, prescriptions, lab results, ANC visits, immunisations, and referrals.
- **FR-PAT-06 (Digital Patient Card & Opaque QR):** Generate a printable/downloadable Digital Patient Card containing an **opaque cryptographic UUID token** (never embedding medical data or PII inside the QR payload). Scanning by an authorised staff member retrieves the patient record according to RBAC permissions and highlights active allergies and clinical alerts.

### 3.2 Module B: Smart Appointment & Queue Management
- **FR-APT-01 (Booking & Categorisation):** Enable online patient booking and staff-assisted booking categorised by service (`General Outpatient`, `Antenatal Care`, `Postnatal Care`, `Child Immunisation`, `Family Planning`, `Chronic Disease Review`, `Laboratory`, `Telehealth`).
- **FR-APT-02 (Triage-Prioritised Smart Queue):** Upon arrival check-in (or walk-in registration), automatically assign a daily service queue token (e.g., `ANC-014`, `GOPD-027`). Support priority tiers (`Emergency` -> `Vulnerable/High-Risk` -> `Scheduled Appointment` -> `Routine Walk-In`) governed by approved triage protocols.
- **FR-APT-03 (Timestamped Flow Tracking):** Record `checked_in_at`, `triage_completed_at`, `consultation_started_at`, and `consultation_ended_at` to calculate exact **Patient Waiting Time** and **Consultation Duration** KPIs.
- **FR-APT-04 (Lifecycle & Missed Visits):** Support rescheduling, cancellation with reason, live queue position display, automated upcoming appointment reminders, and end-of-day transition of unattended bookings to `missed` status (feeding the follow-up alert engine).

### 3.3 Module C: Maternal, Antenatal, Postnatal & Family Planning Healthcare
- **FR-MAT-01 (Pregnancy Registration & EDD):** Register pregnant women into an ANC episode recording gravidity, parity, past obstetric history/complications, Last Menstrual Period (LMP), and clinically approved Estimated Delivery Date (EDD — Naegele's rule or ultrasound override).
- **FR-MAT-02 (ANC Observations & Interventions):** Log gestational age, blood pressure, maternal weight, fundal height, fetal heart rate, fetal presentation, oedema, haemoglobin/packed cell volume, urinalysis (protein/glucose), TT/Td vaccination, IPTp-SP malaria prophylaxis, haematinics, and ITN provision.
- **FR-MAT-03 (Maternal Risk Monitoring System):** Automatically evaluate recorded observations against clinician-configured thresholds (e.g., `BP >= 140/90 mmHg`, severe anaemia `Hb < 7.0 g/dL`, proteinuria `>= ++`, absent fetal heart tones, or >= 2 missed ANC visits) to flag the episode for urgent clinical review. **Clinical Safety Rule BR-CLN-01:** Alerts SHALL always state observable threshold triggers for clinician review and SHALL NEVER output autonomous medical diagnoses.
- **FR-MAT-04 (Delivery, Postnatal & Family Planning):** Record delivery mode/outcomes (for delivery-enabled PHCs), schedule maternal/newborn postnatal visits (24h, day 3, day 7–14, 6 weeks), generate missed ANC/PNC alerts, and maintain confidential Family Planning counselling and contraceptive method follow-up records.

### 3.4 Module D: Child Healthcare, Growth & Immunisation Management
- **FR-CHD-01 (Child Registration & Caregiver Link):** Register infants/children with birth weight, birth delivery details, and many-to-many caregiver links (`mother`, `father`, `guardian`) enabling unified caregiver reminders.
- **FR-CHD-02 (National Vaccination Schedule Engine):** Auto-generate age-based vaccination milestones aligned with Nigeria's National Programme on Immunization (NPI) schedule (Birth: BCG, OPV0, HepB0; 6 weeks: Penta1, PCV1, OPV1, Rota1, IPV1; 10 weeks: Penta2, PCV2, OPV2, Rota2; 14 weeks: Penta3, PCV3, OPV3, IPV2; 6 months: Vitamin A; 9 months: Measles1, Yellow Fever, Meningitis A; 15 months: Measles2).
- **FR-CHD-03 (Vaccine Administration & Growth Monitoring):** Record administered vaccine, dose number, inventory batch linkage, injection site, AEFI notes, and administering nurse. Track weight-for-age, length/height-for-age, and MUAC nutrition classification (`Normal`, `MAM`, `SAM`).
- **FR-CHD-04 (Immunisation Defaulter Tracking Loop):** Automatically detect overdue vaccinations, send caregiver SMS/in-app reminders (where consent exists), generate ward-filtered **Defaulter Lists**, assign a structured follow-up task to the ward's Community Health Worker, and record the follow-up outcome (`Vaccinated`, `Rescheduled`, `Relocated`, `Refused`, `Unreachable`).

### 3.5 Module E: Outpatient Consultation & Communicable/Non-Communicable Disease Management
- **FR-DIS-01 (Clinical Consultation):** Structured outpatient visit documentation: presenting complaints, symptom duration, physical examination, vital signs (BP, temperature, pulse, respiratory rate, SpO2, weight, height, BMI, random/fasting blood glucose), standardized diagnosis code & clinical classification, treatment plan, and follow-up date.
- **FR-DIS-02 (Priority PHC Conditions):** Dedicated clinical workflows and surveillance tags for Malaria (RDT/microscopy confirmed vs clinical), Tuberculosis (DOTS follow-up), HIV/AIDS-related services (restricted access), Hypertension, Diabetes Mellitus, Acute Respiratory Infections, and Diarrhoeal diseases.
- **FR-DIS-03 (Chronic Disease Longitudinal Monitoring):** Enrol Hypertension/Diabetes/TB/HIV patients in continuous monitoring registries displaying time-series BP/glucose charts, medication adherence logs, abnormal reading flags, and overdue review alerts.

### 3.6 Module F: Pharmacy, Essential Drugs & Smart Inventory
- **FR-PHM-01 (Catalogue, Suppliers & Batches):** Register essential drugs, vaccines, and medical consumables with generic/brand names, dosage form, strength, unit, reorder threshold, and supplier details. Track stock by batch number, quantity remaining, cost/programme source (e.g., BHCPF, State Essential Drugs), and expiry date.
- **FR-PHM-02 (Prescription & FEFO Dispensing):** Route clinician prescriptions directly to the Pharmacy queue; enforce First-Expired, First-Out (FEFO) batch selection; block dispensing of expired batches; record dispensed quantities, counselling instructions, and partial fills; and record reason-coded stock adjustments requiring PHC Admin authorisation.
- **FR-PHM-03 (Alerts & Predictive Stock Management):** Trigger automated low-stock and near-expiry (30/60/90-day) alerts, generate consumption reports, and compute **rolling daily consumption rate & estimated days-to-stock-out** to recommend timely reorders.

### 3.7 Module G: Laboratory & Diagnostic Management
- **FR-LAB-01 (Capability-Gated Test Workflow):** Available directly in lab-enabled PHCs; in non-lab PHCs, defaults to **External Laboratory Referral** mode.
- **FR-LAB-02 (Requests, Results & Abnormal Flagging):** Support clinician test orders (e.g., Malaria RDT/MP, PCV/Hb, Urinalysis, Blood Glucose, Sputum AFB, HIV screening, Widal/VDRL), track status (`Requested` -> `Sample Collected` -> `In Progress` -> `Completed` / `Referred Externally`), validate numeric/qualitative results against configured sex/age reference ranges, auto-flag abnormal/critical results, and notify the ordering clinician immediately.

### 3.8 Module H: Electronic Referral & Counter-Referral Management
- **FR-REF-01 (Electronic Referral Creation):** Enable clinicians to generate structured referrals from any Okene PHC to **Reference Hospital, Okene** (or another higher-capacity PHC/secondary hospital), capturing clinical summary, vitals snapshot, provisional diagnosis, treatments already given, referral reason, and urgency (`Emergency`, `Urgent`, `Routine`).
- **FR-REF-02 (Printable Referral Slip & Counter-Referral Feedback):** Produce a clean, printable A4/A5 referral document with verification reference code, track referral status (`Issued` -> `Acknowledged` -> `Patient Attended` -> `Completed` / `Did Not Attend`), and record **Counter-Referral Feedback** (final diagnosis, hospital interventions, continuing PHC follow-up instructions) directly back into the patient's unified EHR.

### 3.9 Module I: Community Health & Household Management
- **FR-COM-01 (Households, Outreach & Screening):** Register Okene communities/wards and households (with head-of-household identifier and member links), assign CHWs, schedule outreach sessions and health education campaigns, record household visits and community BP/malaria/MUAC screenings, and surface the **Household Health Coverage Dashboard** (registered households, children due for immunisation, pregnant women in ANC, households visited, pending follow-ups, community surveillance counts).

### 3.10 Module J: Health Education, Multilingual Communication & Patient Feedback
- **FR-EDU-01 (Multilingual Education & Reminders):** Deliver health education topics (Maternal care, Nutrition, Malaria prevention, Family planning, Hygiene/sanitation, Disease outbreaks, Emergency care) and automated SMS/email/in-app reminders. Support **English (`en`)** and **Ebira (`ebira`)** translations marked `translation_validated = true` by qualified local-language healthcare reviewers.
- **FR-EDU-02 (Scheduled Remote Consultation / Messaging):** Enable non-emergency follow-up messaging and scheduled remote consultations between patients and authorised clinicians/midwives, accompanied by clear emergency care disclaimers.
- **FR-FBK-01 (Patient Feedback & Service Quality):** Allow patients (authenticated or anonymous visit-token mode) to rate Waiting Time, Staff Responsiveness, Medicine Availability, Facility Cleanliness, Service Accessibility, and Overall Experience (1–5 scale + free text), generating aggregated facility quality reports.

### 3.11 Module K: AI-Assisted Preventive Engine & Operational Analytics
- **FR-AI-01 (Phase 1 Rule-Based Preventive Engine):** Evaluate patient records asynchronously and on clinical save against transparent, clinician-configurable rules (missed appointments >= 2, overdue immunisations, missed ANC or abnormal maternal vitals, elevated BP/glucose trends, chronic medication non-adherence) to generate prioritized staff recommendations and follow-up tasks.
- **FR-AI-02 (Phase 2 ML Readiness Pipeline):** Provide a modular Scikit-learn training/evaluation pipeline (Logistic Regression, Decision Tree, Random Forest, Gradient Boosting) gated behind data-sufficiency and clinical-governance checks, reporting Accuracy, Precision, **Recall**, F1-score, ROC-AUC, **Calibration**, and False-Negative/False-Positive rates.
- **FR-ANA-01 (PHC & LGA Operational Dashboards):** Compute and export daily, weekly, monthly, and quarterly indicators: daily attendance, mean waiting time, mean consultation time, ANC visits, immunisations administered, overdue follow-ups, referrals & completion rate, essential drug availability, stock-out incidents, outreach count, and patient satisfaction scores.

---

## 4. Non-Functional Requirements (NFRs)

| ID | Category | Specification & Measurable Acceptance Target |
| :--- | :--- | :--- |
| **NFR-PERF-01** | Record Retrieval & API Latency | Patient search and longitudinal EHR summary retrieval SHALL complete in `< 1.5 seconds` (p95) under normal facility load; New walk-in registration workflow completable in `< 90 seconds`. |
| **NFR-OFF-01** | Offline-First Resilience | As an installable PWA, authorised devices SHALL cache essential reference catalogues and permitted active patient records in **AES-GCM encrypted IndexedDB**, allow offline capture of visits/vitals/immunisations, re-validate user identity and RBAC on reconnection, flag version conflicts for human resolution, and honour remote device/session revocation. |
| **NFR-SEC-01** | Authentication & Cryptography | Passwords hashed with **Argon2id** (or industry-equivalent work factor); TLS 1.2+ in transit; encrypted storage/backups at rest; HttpOnly/Secure/SameSite session tokens; OTP/MFA support for `system_admin` and `phc_admin`; **configurable automatic inactivity logout** (default: 15 minutes on clinical workstations). |
| **NFR-SEC-02** | Tamper-Evident Audit Trail | Append-only `audit_logs` recording actor, role, facility, action (`READ_EHR`, `CREATE`, `UPDATE`, `DISPENSE`, `EXPORT`, `FAILED_LOGIN`), entity ID, timestamp, IP/session fingerprint, and a **cryptographic SHA-256 hash chain** (`prev_hash` + `payload_hash`) so unauthorized log tampering is mathematically detectable. |
| **NFR-REG-01** | Regulatory & Ethical Compliance | Full alignment with the **Nigeria Data Protection Act (NDPA) 2023** and **National Health Act 2014**: explicit informed consent logging, purpose limitation, data minimisation, facility-bounded access, and strict prohibition of real patient PII in development/demonstration environments (synthetic datasets labelled `[SYNTHETIC DEMO]`). |
| **NFR-UX-01** | Usability & Accessibility | Preserve the signature Okene HealthConnect warm light-pink/berry palette; WCAG 2.1 AA contrast and keyboard navigation; low-keystroke clinical forms tailored for busy nurses/records officers on mobile, tablet, and desktop screens. |

---

## 5. Experimental & Service-Delivery Evaluation Framework (HOD Section 11)

To support rigorous academic evaluation, the system SHALL instrument non-invasive operational telemetry (`workflow_timings`) capturing:
1. **Patient Waiting Time:** `mean(consultation_started_at - checked_in_at)`
2. **Registration Efficiency:** `mean(registration_submitted_at - registration_opened_at)`
3. **Record Accessibility:** `mean(ehr_loaded_at - search_initiated_at)`
4. **Appointment Adherence Rate:** `attended_appointments / scheduled_appointments * 100`
5. **Immunisation & Maternal Follow-Up Completion Rate:** `resolved_defaulters / total_overdue * 100`
6. **Essential Medicine Availability & Referral Completion Rate**

Baseline vs. post-deployment statistical scripts SHALL support paired *t*-tests, independent *t*-tests / Mann–Whitney *U* tests, Chi-square tests for categorical adherence outcomes, effect sizes, and 95% confidence intervals — using measured or clearly tagged synthetic benchmark runs without fabricated improvement claims.
