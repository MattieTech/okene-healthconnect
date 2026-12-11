# UML System Analysis & Behavioural Models
## Enhanced Primary Healthcare Service Delivery System (*Okene HealthConnect*)

**Document ID:** OHC-UML-2026-V1.0  
**Development Stage:** Stage 2 (HOD Methodology)  
**Diagrams Included:** Use-Case Model, Outpatient & Triage Activity Diagram, Electronic Referral & Counter-Referral Activity Diagram, Immunisation Defaulter Tracking Activity Diagram, Offline-First Synchronisation Activity Diagram, QR & RBAC EHR Retrieval Sequence Diagram, Preventive Recommendation Sequence Diagram, FEFO Pharmacy Dispensing Sequence Diagram, and Core Domain Class Diagram.

---

## 1. System-Wide Use-Case Diagram (10 Actors Across PHC Subsystems)

```mermaid
flowchart LR
  subgraph ActorsLeft["Primary Clinical & Operational Actors"]
    PAT["Patient / Caregiver"]
    REC["Medical Records Officer"]
    NUR["Nurse / Midwife"]
    DOC["Medical Officer / Clinician"]
    PHM["Pharmacist / Dispenser"]
  end

  subgraph SystemBoundary["Okene HealthConnect — Primary Healthcare Service Delivery System"]
    UC1(["Register Patient & Issue OKN-PHC QR Card"])
    UC2(["Book Appointment, Check-In & Manage Triage Queue"])
    UC3(["Record Vital Signs, Clinical Consultation & Diagnoses"])
    UC4(["Manage ANC, Maternal Risk Flags, PNC & Family Planning"])
    UC5(["Track Child Growth, NPI Vaccines & Defaulter Alerts"])
    UC6(["Process Prescriptions, FEFO Dispensing & Stock Alerts"])
    UC7(["Request Lab Tests, Record Results & Flag Abnormals"])
    UC8(["Issue Electronic Referral & Record Counter-Referral"])
    UC9(["Register Households, Log Outreach & Follow-Up Tasks"])
    UC10(["Access EN/Ebira Health Education & Submit Feedback"])
    UC11(["Review Rule-Based Preventive Recommendations"])
    UC12(["Monitor PHC / LGA Analytics, NHMIS Reports & Audit Trail"])
  end

  subgraph ActorsRight["Community, Diagnostic & Governance Actors"]
    LAB["Laboratory Personnel"]
    CHW["Community Health Worker"]
    PADM["PHC Administrator"]
    LGA["LGA Health Supervisor"]
    SADM["System Administrator"]
  end

  PAT --> UC2
  PAT --> UC10
  REC --> UC1
  REC --> UC2
  NUR --> UC2
  NUR --> UC4
  NUR --> UC5
  NUR --> UC11
  DOC --> UC3
  DOC --> UC4
  DOC --> UC7
  DOC --> UC8
  DOC --> UC11
  PHM --> UC6
  LAB --> UC7
  CHW --> UC5
  CHW --> UC9
  PADM --> UC6
  PADM --> UC12
  LGA --> UC12
  SADM --> UC12
```

---

## 2. Activity Diagrams

### 2.1 Outpatient Registration, Smart Triage Queue & Clinical Consultation Workflow
```mermaid
flowchart TD
  Start(["Patient Arrives at Okene PHC"]) --> HasCard{"Has OKN-PHC ID or QR Card?"}
  HasCard -- "Yes" --> ScanQR["Records Officer Scans Opaque QR / Searches ID"]
  ScanQR --> RetrieveEHR["Verify RBAC & Load Longitudinal Patient Record"]
  HasCard -- "No" --> EnterBio["Enter Biodata, Phone, DOB & Ward"]
  EnterBio --> DupCheck{"Potential Duplicate Detected?"}
  DupCheck -- "Yes" --> HumanVerify["Records Officer Reviews Candidate Records"]
  HumanVerify --> IsSame{"Confirmed Existing Patient?"}
  IsSame -- "Yes" --> RetrieveEHR
  IsSame -- "No" --> GenID["Generate OKN-PHC-YYYY-NNNNNN & Digital QR Card"]
  DupCheck -- "No" --> GenID
  GenID --> RetrieveEHR

  RetrieveEHR --> CheckIn["Check-In Patient & Record checked_in_at Timestamp"]
  CheckIn --> Triage["Nurse Performs Triage & Records Vital Signs"]
  Triage --> Priority{"Emergency or High-Risk Threshold?"}
  Priority -- "Yes" --> FastTrack["Assign Priority Queue Tier & Immediate Clinician Alert"]
  Priority -- "No" --> StandardQ["Assign Service Queue Token (e.g. GOPD-018)"]
  FastTrack --> ConsultStart["Clinician Opens Consultation (consultation_started_at)"]
  StandardQ --> ConsultStart

  ConsultStart --> Assess["Review Allergies, History & Preventive Engine Alerts"]
  Assess --> NeedLab{"Requires Lab Test?"}
  NeedLab -- "Yes (PHC Has Lab)" --> OrderLab["Create Internal Lab Request -> Await Result & Abnormal Flags"]
  NeedLab -- "Yes (No PHC Lab)" --> ExtLab["Generate External Lab Referral"]
  OrderLab --> Diagnose["Record Structured Diagnosis & Clinical Notes"]
  ExtLab --> Diagnose
  NeedLab -- "No" --> Diagnose

  Diagnose --> CanManage{"Manageable Within PHC Capacity?"}
  CanManage -- "No" --> Refer["Initiate Electronic Referral (e.g. Reference Hospital Okene)"]
  CanManage -- "Yes" --> Prescribe["Issue Electronic Prescription & Schedule Follow-Up"]
  Prescribe --> Dispense["Pharmacist Dispenses via FEFO Batch Selection"]
  Refer --> CloseVisit["Record consultation_ended_at & Append SHA-256 Audit Log"]
  Dispense --> CloseVisit
  CloseVisit --> End(["Patient Receives SMS/Ebira Summary & Optional Feedback Prompt"])
```

### 2.2 Electronic Referral & Counter-Referral Workflow (HOD Section 4.8, Page 11)
```mermaid
flowchart TD
  A(["Patient Visits PHC in Okene"]) --> B["Clinical Assessment & Vitals Documentation"]
  B --> C{"Can PHC Manage the Case?"}
  C -- "Yes" --> D["Provide PHC Treatment & Dispense Medication"]
  D --> E["Schedule Follow-Up Appointment"]
  E --> Z(["Update Longitudinal Patient EHR"])

  C -- "No" --> F["Clinician Creates Electronic Referral Request"]
  F --> G["Document Clinical Reason, Provisional Diagnosis & Urgency"]
  G --> H["Select Receiving Facility (e.g. Reference Hospital, Okene)"]
  H --> I["Generate Printable Referral Document with Verification Code"]
  I --> J["Track Status: Issued -> Patient Referred"]
  J --> K{"Did Patient Attend Receiving Facility?"}
  K -- "No (Overdue)" --> L["Trigger CHW / Nurse Referral Defaulter Follow-Up Alert"]
  L --> K
  K -- "Yes" --> M["Record Counter-Referral Outcome, Hospital Diagnosis & Continuing Care Plan"]
  M --> Z
```

### 2.3 Immunisation Defaulter Tracking Workflow (HOD Section 4.4, Page 9)
```mermaid
flowchart TD
  S(["Daily Automated Schedule Scan"]) --> CheckDue{"Child Past Scheduled NPI Vaccine Due Date?"}
  CheckDue -- "No" --> Upcoming{"Due Within 48 Hours?"}
  Upcoming -- "Yes" --> PreSMS["Queue Upcoming Vaccination Reminder (EN / Validated Ebira)"]
  Upcoming -- "No" --> Done(["No Action Needed"])

  CheckDue -- "Yes" --> FlagOverdue["Mark Schedule Entry as OVERDUE & Increment Defaulter Days"]
  FlagOverdue --> CreateAlert["Create Preventive Follow-Up Notification on Nurse Dashboard"]
  CreateAlert --> ConsentCheck{"Caregiver SMS Consent & Valid Phone on File?"}
  ConsentCheck -- "Yes" --> SendSMS["Dispatch Missed-Vaccination SMS Reminder to Caregiver"]
  ConsentCheck -- "No" --> AssignCHW["Auto-Assign Follow-Up Task to Ward Community Health Worker"]
  SendSMS --> AssignCHW
  AssignCHW --> Visit["CHW Conducts Household Visit / Phone Follow-Up"]
  Visit --> LogOutcome["CHW Records Outcome (Rescheduled / Relocated / Refused / Attended)"]
  LogOutcome --> Attended{"Child Brought to PHC & Vaccinated?"}
  Attended -- "Yes" --> RecordDose["Nurse Logs Vaccine Dose, Batch Number & Resolves Defaulter Task"]
  Attended -- "No" --> Escalate["Escalate to PHC Midwife / Supervisor Review"]
```

### 2.4 Offline-First Clinical Capture & Synchronisation Workflow (HOD Section 5.2, Page 14)
```mermaid
flowchart TD
  Login(["Authorised Staff Signs In While Online"]) --> Provision["Issue Device Session & Sync Permitted Facility Dataset to Encrypted IndexedDB"]
  Provision --> NetDrop["Internet Connectivity Lost at PHC"]
  NetDrop --> Capture["Staff Captures New Visit / Vitals / ANC / Immunisation Offline"]
  Capture --> EncryptLocal["Encrypt Payload (AES-GCM) & Append to Local Sync Queue with Vector Version"]
  EncryptLocal --> NetRestore{"Connectivity Restored?"}
  NetRestore -- "No" --> CheckExpiry{"Offline Session Expired or Revoked?"}
  CheckExpiry -- "Yes" --> LockUI["Lock Offline Workspace Until Online Re-Authentication"]
  CheckExpiry -- "No" --> Capture
  NetRestore -- "Yes" --> ReAuth["Validate Staff Token, Active Status, Device Revocation & Facility RBAC"]
  ReAuth --> ValidAuth{"Authorisation Valid?"}
  ValidAuth -- "No" --> Quarantine["Quarantine Queue & Require Supervisor Re-Authentication"]
  ValidAuth -- "Yes" --> ConflictCheck{"Server Record Modified Since Base Version?"}
  ConflictCheck -- "No" --> CommitDB["Commit Transaction to PostgreSQL & Append Audit Log"]
  ConflictCheck -- "Yes" --> FlagConflict["Create Conflict Review Item for Clinician / Records Officer Resolution"]
```

---

## 3. Sequence Diagrams

### 3.1 QR Digital Patient Card Scan, RBAC Enforcement & Tamper-Evident Audit Logging
```mermaid
sequenceDiagram
  autonumber
  actor Nurse as Nurse / Clinician
  participant UI as Next.js PWA Workspace
  participant API as Backend REST API (RBAC Guard)
  participant DB as PostgreSQL Database
  participant Audit as Tamper-Evident Audit Service

  Nurse->>UI: Scan Patient QR Card (opaque qr_token UUID)
  UI->>API: GET /api/v1/patients/by-qr/{qr_token} (Auth Cookie / Bearer)
  API->>DB: Verify staff session, active status, role & facility_id
  alt Unauthenticated or Unauthorized Role (e.g. CHW scanning full EHR)
    API->>Audit: append_event(DENIED_QR_LOOKUP, actor, qr_token, prev_hash)
    API-->>UI: 403 Forbidden (Safe error response)
  else Authorized Clinical Staff
    API->>DB: Fetch patient demographics, allergies, active alerts & non-restricted visits
    Note over API,DB: Restricted HIV/FP records excluded unless can_access_sensitive_clinical = true
    API->>Audit: append_event(READ_PATIENT_EHR, actor, patient_id, facility_id, sha256_chain)
    API-->>UI: 200 OK (Patient Summary + Highlighted Allergies & Overdue Alerts)
    UI-->>Nurse: Render Unified Patient Header & Prominent Allergy/Risk Banners
  end
```

### 3.2 Rule-Based Preventive Recommendation Engine & Clinician Review
```mermaid
sequenceDiagram
  autonumber
  actor Midwife as Nurse / Midwife
  participant UI as ANC Clinical Form
  participant API as Maternal Health Service
  participant Engine as Rule-Based Preventive Engine
  participant DB as PostgreSQL Database
  participant Notif as Notification Service

  Midwife->>UI: Submit ANC Observation (BP: 148/96 mmHg, Proteinuria: ++)
  UI->>API: POST /api/v1/maternal/anc-visits
  API->>DB: Save ANC visit & vital signs within transaction
  API->>Engine: evaluate_patient_rules(patient_id, trigger="ANC_VISIT_SAVED")
  Engine->>DB: Load active clinician-approved thresholds & attendance history
  Engine-->>API: Flag: HIGH_MATERNAL_BP_AND_PROTEINURIA (Requires Clinical Review — Not a Diagnosis)
  API->>DB: Persist PreventiveAlert (status="PENDING_CLINICIAN_REVIEW", severity="HIGH")
  API->>Notif: Notify Facility Medical Officer & Midwife Workspace
  API-->>UI: 201 Created + Clinical Review Flag Banner
  UI-->>Midwife: Display Alert & Prompt Immediate Clinician Escalation / Referral Option
```

### 3.3 Prescription Processing, FEFO Batch Dispensing & Predictive Stock Check
```mermaid
sequenceDiagram
  autonumber
  actor Doc as Clinician
  actor Pharm as Pharmacist
  participant API as Pharmacy & Inventory API
  participant DB as PostgreSQL Database
  participant StockAI as Stock Depletion Estimator

  Doc->>API: POST /api/v1/consultations/{id}/prescriptions
  API->>DB: Insert Prescription (status="PENDING_DISPENSE")
  Pharm->>API: GET /api/v1/pharmacy/prescriptions?status=PENDING_DISPENSE
  API-->>Pharm: Prescription items + earliest non-expired FEFO batch suggestions
  Pharm->>API: POST /api/v1/pharmacy/dispense (prescription_id, batch_allocations)
  API->>DB: Lock InventoryBatch rows (SELECT ... FOR UPDATE), verify expiry > today & qty >= dispensed
  API->>DB: Deduct batch qty, insert DispensingRecord & StockTransaction, update Prescription status
  API->>StockAI: recalculate_days_to_stockout(drug_id, facility_id)
  alt Remaining Stock <= Reorder Threshold or Predicted Stock-Out < 14 Days
    StockAI->>DB: Create LowStockAlert for Pharmacist & PHC Administrator
  end
  API-->>Pharm: 200 OK (Dispensing Receipt + Updated Batch Balance)
```

---

## 4. Core Domain Class Diagram

```mermaid
classDiagram
  class Facility {
    +UUID facility_id
    +String code
    +String name
    +String ward
    +String lga
    +String facility_tier
    +Boolean has_laboratory
    +Boolean has_delivery_services
    +Boolean has_pharmacy
  }

  class User {
    +UUID user_id
    +String email
    +String phone
    +String password_hash
    +RoleCode role
    +Boolean is_active
    +Boolean mfa_enabled
  }

  class Patient {
    +UUID patient_id
    +String patient_number
    +UUID qr_token
    +String first_name
    +String last_name
    +Date date_of_birth
    +String sex
    +String phone
    +String ward
    +String preferred_language
  }

  class Appointment {
    +UUID appointment_id
    +String service_category
    +DateTime scheduled_for
    +String priority_tier
    +Int queue_number
    +String status
    +DateTime checked_in_at
  }

  class Visit {
    +UUID visit_id
    +String visit_type
    +String sensitivity_level
    +DateTime consultation_started_at
    +DateTime consultation_ended_at
    +String clinical_notes
  }

  class VitalSign {
    +UUID vital_id
    +Int systolic_bp
    +Int diastolic_bp
    +Decimal temperature_c
    +Decimal weight_kg
    +Decimal height_cm
    +Decimal blood_glucose_mmol
  }

  class Diagnosis {
    +UUID diagnosis_id
    +String icd_code
    +String condition_category
    +String description
    +Boolean is_chronic
  }

  class ANCEpisode {
    +UUID anc_episode_id
    +Int gravida
    +Int para
    +Date lmp_date
    +Date edd_date
    +String risk_level
    +String outcome_status
  }

  class ImmunisationRecord {
    +UUID immunisation_id
    +String vaccine_code
    +Int dose_number
    +Date due_date
    +Date date_administered
    +String status
  }

  class Prescription {
    +UUID prescription_id
    +String status
    +DateTime prescribed_at
  }

  class InventoryBatch {
    +UUID inventory_id
    +String batch_number
    +Int quantity_on_hand
    +Date expiry_date
  }

  class Referral {
    +UUID referral_id
    +String urgency
    +String reason
    +String status
    +String counter_referral_feedback
  }

  class PreventiveAlert {
    +UUID alert_id
    +String rule_code
    +String severity
    +String recommendation_text
    +String review_status
  }

  class AuditLog {
    +UUID log_id
    +String action
    +String entity_type
    +UUID entity_id
    +String prev_hash
    +String record_hash
    +DateTime created_at
  }

  Facility "1" --> "*" User : employs
  Facility "1" --> "*" Visit : hosts
  Facility "1" --> "*" InventoryBatch : stocks
  Patient "1" --> "*" Appointment : books
  Patient "1" --> "*" Visit : attends
  Patient "1" --> "*" ANCEpisode : enrols
  Patient "1" --> "*" ImmunisationRecord : receives
  Patient "1" --> "*" PreventiveAlert : triggers
  Patient "1" --> "*" Referral : referred_via
  Visit "1" --> "0..*" VitalSign : records
  Visit "1" --> "0..*" Diagnosis : establishes
  Visit "1" --> "0..*" Prescription : generates
  Prescription "1" --> "*" InventoryBatch : dispensed_from
  User "1" --> "*" AuditLog : generates
```
