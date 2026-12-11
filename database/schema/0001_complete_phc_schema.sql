-- ============================================================================
-- Okene HealthConnect — Stage 4: Canonical PostgreSQL Relational Schema (3NF)
-- Project: Enhanced Service Delivery System for Primary Healthcare Centres
--          in Okene LGA, Kogi State, Nigeria
-- Compliance: HOD 31-Page Development Specification, NDPA 2023, National Health Act 2014
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ----------------------------------------------------------------------------
-- 1. FACILITIES & SERVICE CATALOGUE
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS facilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(24) NOT NULL UNIQUE,
    name VARCHAR(160) NOT NULL,
    ward VARCHAR(80) NOT NULL,
    lga VARCHAR(80) NOT NULL DEFAULT 'Okene',
    state VARCHAR(80) NOT NULL DEFAULT 'Kogi',
    facility_tier VARCHAR(32) NOT NULL CHECK (facility_tier IN ('health_post', 'mch_clinic', 'phc', 'referral_hospital')),
    address TEXT NOT NULL DEFAULT '',
    phone VARCHAR(32) NOT NULL DEFAULT '',
    operating_hours VARCHAR(120) NOT NULL DEFAULT 'Mon–Sat: 8:00 AM – 5:00 PM',
    has_laboratory BOOLEAN NOT NULL DEFAULT FALSE,
    has_delivery_services BOOLEAN NOT NULL DEFAULT FALSE,
    has_pharmacy BOOLEAN NOT NULL DEFAULT TRUE,
    has_immunisation BOOLEAN NOT NULL DEFAULT TRUE,
    has_telehealth BOOLEAN NOT NULL DEFAULT TRUE,
    has_hiv_tb_services BOOLEAN NOT NULL DEFAULT FALSE,
    is_referral_destination BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_facilities_ward ON facilities (ward);
CREATE INDEX IF NOT EXISTS idx_facilities_tier ON facilities (facility_tier);

CREATE TABLE IF NOT EXISTS service_catalogues (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(32) NOT NULL UNIQUE,
    name VARCHAR(120) NOT NULL,
    category VARCHAR(40) NOT NULL CHECK (category IN (
        'outpatient', 'anc', 'pnc', 'immunisation', 'family_planning',
        'chronic_care', 'laboratory', 'pharmacy', 'community_health', 'telehealth'
    )),
    queue_prefix VARCHAR(8) NOT NULL DEFAULT 'GOPD',
    default_duration_mins INTEGER NOT NULL DEFAULT 20 CHECK (default_duration_mins > 0),
    requires_capability VARCHAR(40),
    description TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- ----------------------------------------------------------------------------
-- 2. ROLES & USERS (10 HOD RBAC ROLES)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS roles (
    code VARCHAR(32) PRIMARY KEY CHECK (code IN (
        'system_admin',
        'phc_admin',
        'clinician',
        'nurse_midwife',
        'chw',
        'pharmacist',
        'lab_personnel',
        'records_officer',
        'patient',
        'lga_supervisor'
    )),
    name VARCHAR(80) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    permissions JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(254) UNIQUE,
    phone VARCHAR(24) UNIQUE,
    password VARCHAR(256) NOT NULL,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    role VARCHAR(32) NOT NULL REFERENCES roles(code) ON DELETE RESTRICT DEFAULT 'patient',
    facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
    assigned_ward VARCHAR(80) NOT NULL DEFAULT '',
    preferred_ward VARCHAR(80) NOT NULL DEFAULT '',
    date_of_birth DATE,
    gender VARCHAR(24) CHECK (gender IS NULL OR gender IN ('female', 'male', 'prefer_not_to_say')),
    emergency_contact_name VARCHAR(120) NOT NULL DEFAULT '',
    emergency_contact_phone VARCHAR(24) NOT NULL DEFAULT '',
    can_access_sensitive_clinical BOOLEAN NOT NULL DEFAULT FALSE,
    mfa_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    is_staff BOOLEAN NOT NULL DEFAULT FALSE,
    is_superuser BOOLEAN NOT NULL DEFAULT FALSE,
    last_login TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_user_identifier CHECK (email IS NOT NULL OR phone IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_users_role_facility ON users (role, facility_id);

-- ----------------------------------------------------------------------------
-- 3. COMMUNITY HOUSEHOLDS & PATIENTS (MODULE A & MODULE I)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS households (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_code VARCHAR(32) NOT NULL UNIQUE,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    registered_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ward VARCHAR(80) NOT NULL,
    community VARCHAR(120) NOT NULL,
    head_of_household_name VARCHAR(140) NOT NULL,
    phone VARCHAR(24) NOT NULL DEFAULT '',
    address_landmark TEXT NOT NULL DEFAULT '',
    has_treated_mosquito_nets BOOLEAN NOT NULL DEFAULT FALSE,
    water_source VARCHAR(64) NOT NULL DEFAULT '',
    sanitation_type VARCHAR(64) NOT NULL DEFAULT '',
    is_synthetic_demo BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patients (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_number VARCHAR(24) NOT NULL UNIQUE, -- Format: OKN-PHC-YYYY-NNNNNN
    qr_token UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(), -- Opaque non-PII QR identifier
    portal_user_id UUID UNIQUE REFERENCES users(id) ON DELETE SET NULL,
    primary_facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    household_id UUID REFERENCES households(id) ON DELETE SET NULL,
    registered_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    first_name VARCHAR(80) NOT NULL,
    middle_name VARCHAR(80) NOT NULL DEFAULT '',
    last_name VARCHAR(80) NOT NULL,
    date_of_birth DATE NOT NULL,
    dob_estimated BOOLEAN NOT NULL DEFAULT FALSE,
    sex VARCHAR(16) NOT NULL CHECK (sex IN ('female', 'male')),
    phone VARCHAR(24) NOT NULL DEFAULT '',
    email VARCHAR(254) NOT NULL DEFAULT '',
    ward VARCHAR(80) NOT NULL DEFAULT '',
    community VARCHAR(120) NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    blood_group VARCHAR(8) NOT NULL DEFAULT '' CHECK (blood_group IN ('', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')),
    genotype VARCHAR(8) NOT NULL DEFAULT '' CHECK (genotype IN ('', 'AA', 'AS', 'AC', 'SS', 'SC')),
    preferred_language VARCHAR(16) NOT NULL DEFAULT 'en' CHECK (preferred_language IN ('en', 'ebira')),
    bhcpf_enrolment_id VARCHAR(40) NOT NULL DEFAULT '',
    is_vulnerable_priority BOOLEAN NOT NULL DEFAULT FALSE,
    is_synthetic_demo BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_patients_lookup ON patients (last_name, first_name, date_of_birth);
CREATE INDEX IF NOT EXISTS idx_patients_phone ON patients (phone);
CREATE INDEX IF NOT EXISTS idx_patients_facility ON patients (primary_facility_id);

CREATE TABLE IF NOT EXISTS patient_contacts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    caregiver_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    contact_type VARCHAR(24) NOT NULL CHECK (contact_type IN ('next_of_kin', 'emergency', 'caregiver')),
    full_name VARCHAR(140) NOT NULL,
    relationship VARCHAR(48) NOT NULL,
    phone VARCHAR(24) NOT NULL,
    address TEXT NOT NULL DEFAULT '',
    receives_sms_reminders BOOLEAN NOT NULL DEFAULT TRUE,
    is_primary BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patient_consents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE CASCADE,
    consent_type VARCHAR(40) NOT NULL CHECK (consent_type IN (
        'clinical_record_storage', 'sms_and_voice_reminders', 'referral_data_sharing', 'telehealth_communication'
    )),
    granted BOOLEAN NOT NULL DEFAULT TRUE,
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    notes TEXT NOT NULL DEFAULT '',
    granted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS allergies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    allergen VARCHAR(120) NOT NULL,
    category VARCHAR(24) NOT NULL CHECK (category IN ('drug', 'food', 'environmental', 'vaccine')),
    severity VARCHAR(24) NOT NULL CHECK (severity IN ('mild', 'moderate', 'severe', 'life_threatening')),
    reaction TEXT NOT NULL,
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS medical_histories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    condition_name VARCHAR(160) NOT NULL,
    category VARCHAR(24) NOT NULL CHECK (category IN ('chronic', 'communicable', 'surgical', 'obstetric', 'family')),
    diagnosis_date DATE,
    status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'controlled', 'resolved')),
    sensitivity_level VARCHAR(16) NOT NULL DEFAULT 'standard' CHECK (sensitivity_level IN ('standard', 'restricted')),
    notes TEXT NOT NULL DEFAULT '',
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 4. APPOINTMENTS, TRIAGE & SMART QUEUE (MODULE B)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS appointments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    service_id UUID NOT NULL REFERENCES service_catalogues(id) ON DELETE RESTRICT,
    booked_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    assigned_clinician_id UUID REFERENCES users(id) ON DELETE SET NULL,
    scheduled_date DATE NOT NULL,
    scheduled_time TIME,
    booking_channel VARCHAR(24) NOT NULL DEFAULT 'staff_assisted' CHECK (booking_channel IN ('patient_portal', 'staff_assisted', 'follow_up', 'chw_referral')),
    priority_tier VARCHAR(24) NOT NULL DEFAULT 'scheduled' CHECK (priority_tier IN ('emergency', 'vulnerable', 'scheduled', 'walk_in')),
    queue_number INTEGER,
    queue_token VARCHAR(20) NOT NULL DEFAULT '',
    reason TEXT NOT NULL DEFAULT '',
    status VARCHAR(24) NOT NULL DEFAULT 'scheduled' CHECK (status IN (
        'scheduled', 'checked_in', 'triaged', 'in_consultation', 'completed', 'rescheduled', 'cancelled', 'missed'
    )),
    checked_in_at TIMESTAMPTZ,
    triage_completed_at TIMESTAMPTZ,
    consultation_started_at TIMESTAMPTZ,
    consultation_ended_at TIMESTAMPTZ,
    cancellation_reason TEXT NOT NULL DEFAULT '',
    rescheduled_from_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_queue ON appointments (facility_id, scheduled_date, status, priority_tier, queue_number);

-- ----------------------------------------------------------------------------
-- 5. VISITS, VITAL SIGNS & DISEASE MANAGEMENT (MODULE E)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_number VARCHAR(28) NOT NULL UNIQUE,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    appointment_id UUID REFERENCES appointments(id) ON DELETE SET NULL,
    attending_staff_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    visit_type VARCHAR(32) NOT NULL CHECK (visit_type IN (
        'outpatient', 'anc', 'pnc', 'immunisation', 'family_planning', 'chronic_review', 'emergency', 'telehealth'
    )),
    sensitivity_level VARCHAR(16) NOT NULL DEFAULT 'standard' CHECK (sensitivity_level IN ('standard', 'restricted')),
    chief_complaint TEXT NOT NULL,
    history_of_present_illness TEXT NOT NULL DEFAULT '',
    physical_examination TEXT NOT NULL DEFAULT '',
    clinical_assessment TEXT NOT NULL DEFAULT '',
    treatment_plan TEXT NOT NULL DEFAULT '',
    follow_up_date DATE,
    outcome VARCHAR(32) NOT NULL DEFAULT 'treated_outpatient' CHECK (outcome IN (
        'treated_outpatient', 'admitted_observation', 'referred_higher_facility', 'follow_up_scheduled'
    )),
    consultation_started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    consultation_ended_at TIMESTAMPTZ,
    offline_client_uuid UUID UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS vital_signs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID REFERENCES visits(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    systolic_bp INTEGER CHECK (systolic_bp IS NULL OR (systolic_bp BETWEEN 40 AND 300)),
    diastolic_bp INTEGER CHECK (diastolic_bp IS NULL OR (diastolic_bp BETWEEN 20 AND 200)),
    temperature_c NUMERIC(4,1) CHECK (temperature_c IS NULL OR (temperature_c BETWEEN 30.0 AND 45.0)),
    pulse_bpm INTEGER CHECK (pulse_bpm IS NULL OR (pulse_bpm BETWEEN 20 AND 260)),
    respiratory_rate INTEGER CHECK (respiratory_rate IS NULL OR (respiratory_rate BETWEEN 5 AND 100)),
    spo2_pct INTEGER CHECK (spo2_pct IS NULL OR (spo2_pct BETWEEN 40 AND 100)),
    weight_kg NUMERIC(5,2) CHECK (weight_kg IS NULL OR (weight_kg BETWEEN 0.3 AND 350.0)),
    height_cm NUMERIC(5,2) CHECK (height_cm IS NULL OR (height_cm BETWEEN 20.0 AND 250.0)),
    muac_cm NUMERIC(4,1) CHECK (muac_cm IS NULL OR (muac_cm BETWEEN 5.0 AND 60.0)),
    blood_glucose_mmol NUMERIC(4,1) CHECK (blood_glucose_mmol IS NULL OR (blood_glucose_mmol BETWEEN 0.5 AND 45.0)),
    glucose_context VARCHAR(16) NOT NULL DEFAULT '' CHECK (glucose_context IN ('', 'fasting', 'random')),
    is_abnormal BOOLEAN NOT NULL DEFAULT FALSE,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS diagnoses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID NOT NULL REFERENCES visits(id) ON DELETE CASCADE,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    diagnosed_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    icd_code VARCHAR(16) NOT NULL DEFAULT '',
    disease_category VARCHAR(32) NOT NULL CHECK (disease_category IN (
        'malaria', 'tuberculosis', 'hiv_related', 'hypertension', 'diabetes',
        'respiratory_infection', 'diarrhoeal_disease', 'maternal_condition', 'nutritional', 'other'
    )),
    certainty VARCHAR(16) NOT NULL DEFAULT 'confirmed' CHECK (certainty IN ('provisional', 'confirmed')),
    title VARCHAR(180) NOT NULL,
    clinical_notes TEXT NOT NULL DEFAULT '',
    is_chronic_enrolled BOOLEAN NOT NULL DEFAULT FALSE,
    medication_adherence VARCHAR(24) NOT NULL DEFAULT '' CHECK (medication_adherence IN ('', 'good', 'fair', 'poor')),
    next_review_date DATE,
    sensitivity_level VARCHAR(16) NOT NULL DEFAULT 'standard' CHECK (sensitivity_level IN ('standard', 'restricted')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 6. MATERNAL, ANTENATAL, POSTNATAL & FAMILY PLANNING (MODULE C)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS anc_episodes (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    registered_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    gravida INTEGER NOT NULL CHECK (gravida >= 1),
    para INTEGER NOT NULL CHECK (para >= 0),
    lmp_date DATE NOT NULL,
    edd_date DATE NOT NULL,
    edd_calculation_method VARCHAR(24) NOT NULL DEFAULT 'lmp_naegele' CHECK (edd_calculation_method IN ('lmp_naegele', 'ultrasound')),
    previous_caesarean BOOLEAN NOT NULL DEFAULT FALSE,
    obstetric_history_notes TEXT NOT NULL DEFAULT '',
    risk_level VARCHAR(16) NOT NULL DEFAULT 'low' CHECK (risk_level IN ('low', 'moderate', 'high')),
    planned_delivery_facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
    delivery_plan_notes TEXT NOT NULL DEFAULT '',
    status VARCHAR(24) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'delivered', 'referred', 'closed')),
    delivery_date DATE,
    delivery_mode VARCHAR(32) NOT NULL DEFAULT '',
    delivery_outcome VARCHAR(64) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS anc_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    anc_episode_id UUID NOT NULL REFERENCES anc_episodes(id) ON DELETE RESTRICT,
    visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
    recorded_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    contact_number INTEGER NOT NULL CHECK (contact_number >= 1),
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    gestational_age_weeks INTEGER NOT NULL CHECK (gestational_age_weeks BETWEEN 1 AND 45),
    systolic_bp INTEGER NOT NULL,
    diastolic_bp INTEGER NOT NULL,
    weight_kg NUMERIC(5,2) NOT NULL,
    fundal_height_cm NUMERIC(4,1),
    fetal_heart_rate INTEGER,
    fetal_presentation VARCHAR(32) NOT NULL DEFAULT '',
    oedema_present BOOLEAN NOT NULL DEFAULT FALSE,
    urine_protein VARCHAR(16) NOT NULL DEFAULT 'negative',
    urine_glucose VARCHAR(16) NOT NULL DEFAULT 'negative',
    haemoglobin_g_dl NUMERIC(4,1),
    iptp_sp_given BOOLEAN NOT NULL DEFAULT FALSE,
    tt_vaccine_given BOOLEAN NOT NULL DEFAULT FALSE,
    iron_folate_dispensed BOOLEAN NOT NULL DEFAULT TRUE,
    health_education_topics TEXT NOT NULL DEFAULT '',
    risk_flags JSONB NOT NULL DEFAULT '[]'::jsonb,
    requires_clinician_review BOOLEAN NOT NULL DEFAULT FALSE,
    next_appointment_date DATE,
    clinical_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS postnatal_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    anc_episode_id UUID REFERENCES anc_episodes(id) ON DELETE SET NULL,
    mother_patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    newborn_patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
    recorded_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    visit_timing VARCHAR(24) NOT NULL CHECK (visit_timing IN ('within_24h', 'day_3', 'day_7_to_14', 'week_6')),
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    maternal_bp VARCHAR(16) NOT NULL DEFAULT '',
    maternal_temp_c NUMERIC(4,1),
    uterine_involution_normal BOOLEAN NOT NULL DEFAULT TRUE,
    breastfeeding_counselled BOOLEAN NOT NULL DEFAULT TRUE,
    newborn_cord_status VARCHAR(48) NOT NULL DEFAULT 'clean_and_dry',
    newborn_weight_kg NUMERIC(4,2),
    notes TEXT NOT NULL DEFAULT '',
    next_visit_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS family_planning_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    recorded_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    counselling_provided BOOLEAN NOT NULL DEFAULT TRUE,
    method_category VARCHAR(40) NOT NULL CHECK (method_category IN (
        'oral_pills', 'injectable', 'implant', 'iud', 'barrier_condoms', 'natural_counselling', 'none'
    )),
    acceptor_type VARCHAR(24) NOT NULL DEFAULT 'new' CHECK (acceptor_type IN ('new', 'revisit', 'method_switch', 'discontinuation')),
    next_follow_up_date DATE,
    confidential_notes TEXT NOT NULL DEFAULT '',
    sensitivity_level VARCHAR(16) NOT NULL DEFAULT 'restricted',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 7. CHILD HEALTH, GROWTH & IMMUNISATION (MODULE D)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS vaccine_schedules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    vaccine_code VARCHAR(24) NOT NULL UNIQUE,
    vaccine_name VARCHAR(120) NOT NULL,
    dose_number INTEGER NOT NULL DEFAULT 1,
    recommended_age_weeks INTEGER NOT NULL CHECK (recommended_age_weeks >= 0),
    milestone_label VARCHAR(40) NOT NULL,
    route_of_administration VARCHAR(32) NOT NULL,
    target_disease VARCHAR(160) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS growth_measurements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    measured_date DATE NOT NULL DEFAULT CURRENT_DATE,
    age_in_months NUMERIC(5,1) NOT NULL CHECK (age_in_months >= 0),
    weight_kg NUMERIC(5,2) NOT NULL CHECK (weight_kg > 0),
    height_cm NUMERIC(5,2),
    head_circumference_cm NUMERIC(4,1),
    muac_cm NUMERIC(4,1),
    nutrition_classification VARCHAR(24) NOT NULL DEFAULT 'normal' CHECK (nutrition_classification IN (
        'normal', 'moderate_acute_malnutrition', 'severe_acute_malnutrition', 'at_risk_overweight'
    )),
    feeding_practice VARCHAR(48) NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 8. PHARMACY, ESSENTIAL DRUGS & FEFO INVENTORY (MODULE F)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS drugs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(32) NOT NULL UNIQUE,
    generic_name VARCHAR(140) NOT NULL,
    brand_name VARCHAR(140) NOT NULL DEFAULT '',
    category VARCHAR(40) NOT NULL CHECK (category IN (
        'antimalarial', 'antibiotic', 'antihypertensive', 'antidiabetic',
        'analgesic_antipyretic', 'maternal_supplement', 'ors_zinc', 'vaccine', 'consumable', 'other'
    )),
    dosage_form VARCHAR(40) NOT NULL,
    strength VARCHAR(60) NOT NULL DEFAULT '',
    unit VARCHAR(24) NOT NULL DEFAULT 'tablet',
    default_reorder_level INTEGER NOT NULL DEFAULT 100 CHECK (default_reorder_level >= 0),
    is_essential_medicine BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(160) NOT NULL,
    supplier_type VARCHAR(32) NOT NULL CHECK (supplier_type IN ('state_medical_store', 'bhcpf_programme', 'national_immunisation', 'approved_vendor', 'partner_ngo')),
    contact_person VARCHAR(120) NOT NULL DEFAULT '',
    phone VARCHAR(24) NOT NULL DEFAULT '',
    email VARCHAR(254) NOT NULL DEFAULT '',
    address TEXT NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS inventory_batches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    drug_id UUID NOT NULL REFERENCES drugs(id) ON DELETE RESTRICT,
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
    batch_number VARCHAR(64) NOT NULL,
    quantity_received INTEGER NOT NULL CHECK (quantity_received > 0),
    quantity_on_hand INTEGER NOT NULL CHECK (quantity_on_hand >= 0),
    reorder_threshold INTEGER NOT NULL DEFAULT 50 CHECK (reorder_threshold >= 0),
    expiry_date DATE NOT NULL,
    received_date DATE NOT NULL DEFAULT CURRENT_DATE,
    received_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (facility_id, drug_id, batch_number)
);

CREATE INDEX IF NOT EXISTS idx_inventory_fefo ON inventory_batches (facility_id, drug_id, expiry_date);

CREATE TABLE IF NOT EXISTS immunisation_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    vaccine_schedule_id UUID NOT NULL REFERENCES vaccine_schedules(id) ON DELETE RESTRICT,
    facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
    inventory_batch_id UUID REFERENCES inventory_batches(id) ON DELETE SET NULL,
    administered_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    due_date DATE NOT NULL,
    date_administered DATE,
    batch_number_text VARCHAR(64) NOT NULL DEFAULT '',
    status VARCHAR(24) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'administered', 'overdue', 'contraindicated')),
    aefi_observed BOOLEAN NOT NULL DEFAULT FALSE,
    notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (patient_id, vaccine_schedule_id)
);

CREATE TABLE IF NOT EXISTS prescriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID NOT NULL REFERENCES visits(id) ON DELETE RESTRICT,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    prescribed_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'partially_dispensed', 'dispensed', 'cancelled')),
    clinical_notes TEXT NOT NULL DEFAULT '',
    prescribed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prescription_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prescription_id UUID NOT NULL REFERENCES prescriptions(id) ON DELETE CASCADE,
    drug_id UUID NOT NULL REFERENCES drugs(id) ON DELETE RESTRICT,
    dosage_instruction VARCHAR(160) NOT NULL,
    frequency VARCHAR(64) NOT NULL,
    duration_days INTEGER NOT NULL CHECK (duration_days > 0),
    quantity_prescribed INTEGER NOT NULL CHECK (quantity_prescribed > 0),
    quantity_dispensed INTEGER NOT NULL DEFAULT 0 CHECK (quantity_dispensed >= 0)
);

CREATE TABLE IF NOT EXISTS dispensing_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prescription_item_id UUID NOT NULL REFERENCES prescription_items(id) ON DELETE RESTRICT,
    inventory_batch_id UUID NOT NULL REFERENCES inventory_batches(id) ON DELETE RESTRICT,
    dispensed_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    quantity_dispensed INTEGER NOT NULL CHECK (quantity_dispensed > 0),
    counselling_notes TEXT NOT NULL DEFAULT '',
    dispensed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stock_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    inventory_batch_id UUID NOT NULL REFERENCES inventory_batches(id) ON DELETE RESTRICT,
    transaction_type VARCHAR(24) NOT NULL CHECK (transaction_type IN ('receipt', 'dispense', 'adjustment', 'expired_writeoff', 'transfer')),
    quantity_delta INTEGER NOT NULL,
    reason TEXT NOT NULL DEFAULT '',
    performed_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    authorised_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 9. LABORATORY & ELECTRONIC REFERRALS (MODULE G & MODULE H)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lab_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    requested_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    test_code VARCHAR(32) NOT NULL,
    test_name VARCHAR(140) NOT NULL,
    priority VARCHAR(16) NOT NULL DEFAULT 'routine' CHECK (priority IN ('urgent', 'routine')),
    status VARCHAR(24) NOT NULL DEFAULT 'requested' CHECK (status IN (
        'requested', 'sample_collected', 'in_progress', 'completed', 'referred_external', 'cancelled'
    )),
    external_lab_facility VARCHAR(160) NOT NULL DEFAULT '',
    clinical_indication TEXT NOT NULL DEFAULT '',
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lab_results (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    lab_request_id UUID NOT NULL UNIQUE REFERENCES lab_requests(id) ON DELETE RESTRICT,
    recorded_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    result_value VARCHAR(180) NOT NULL,
    unit VARCHAR(32) NOT NULL DEFAULT '',
    reference_range VARCHAR(80) NOT NULL DEFAULT '',
    is_abnormal BOOLEAN NOT NULL DEFAULT FALSE,
    interpretation_notes TEXT NOT NULL DEFAULT '',
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS referrals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_number VARCHAR(28) NOT NULL UNIQUE,
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    visit_id UUID REFERENCES visits(id) ON DELETE SET NULL,
    source_facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    destination_facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    referred_by_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    urgency VARCHAR(16) NOT NULL CHECK (urgency IN ('emergency', 'urgent', 'routine')),
    reason_for_referral TEXT NOT NULL,
    provisional_diagnosis VARCHAR(200) NOT NULL,
    clinical_summary TEXT NOT NULL,
    pre_referral_treatment TEXT NOT NULL DEFAULT '',
    status VARCHAR(24) NOT NULL DEFAULT 'issued' CHECK (status IN (
        'issued', 'acknowledged', 'patient_attended', 'completed', 'did_not_attend'
    )),
    referred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    attended_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS counter_referrals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    referral_id UUID NOT NULL UNIQUE REFERENCES referrals(id) ON DELETE RESTRICT,
    recorded_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    receiving_clinician_name VARCHAR(140) NOT NULL,
    final_diagnosis VARCHAR(200) NOT NULL,
    treatment_provided TEXT NOT NULL,
    phc_follow_up_plan TEXT NOT NULL,
    outcome_status VARCHAR(40) NOT NULL DEFAULT 'stabilised_for_phc_followup',
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 10. COMMUNITY OUTREACH, AI RECOMMENDATIONS, EDUCATION & FEEDBACK
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS community_outreaches (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    lead_chw_id UUID REFERENCES users(id) ON DELETE SET NULL,
    ward VARCHAR(80) NOT NULL,
    community VARCHAR(120) NOT NULL,
    activity_type VARCHAR(32) NOT NULL CHECK (activity_type IN ('outreach_clinic', 'community_screening', 'health_education_campaign', 'immunisation_drive')),
    title VARCHAR(180) NOT NULL,
    scheduled_date DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
    participants_count INTEGER NOT NULL DEFAULT 0,
    screened_count INTEGER NOT NULL DEFAULT 0,
    referrals_generated INTEGER NOT NULL DEFAULT 0,
    summary_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS household_visits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    household_id UUID NOT NULL REFERENCES households(id) ON DELETE RESTRICT,
    chw_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    visit_date DATE NOT NULL DEFAULT CURRENT_DATE,
    purpose VARCHAR(80) NOT NULL,
    pregnant_women_identified INTEGER NOT NULL DEFAULT 0,
    under_five_children_checked INTEGER NOT NULL DEFAULT 0,
    findings TEXT NOT NULL DEFAULT '',
    follow_up_required BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS recommendation_rules (
    code VARCHAR(48) PRIMARY KEY,
    name VARCHAR(160) NOT NULL,
    category VARCHAR(32) NOT NULL CHECK (category IN ('maternal_anc', 'child_immunisation', 'chronic_ncd', 'appointment_followup', 'inventory')),
    severity VARCHAR(16) NOT NULL CHECK (severity IN ('low', 'moderate', 'high', 'critical')),
    threshold_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    recommendation_template TEXT NOT NULL,
    approved_by_role VARCHAR(64) NOT NULL DEFAULT 'Chief Medical Officer / Clinical Governance',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS preventive_alerts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE CASCADE,
    rule_code VARCHAR(48) NOT NULL REFERENCES recommendation_rules(code) ON DELETE RESTRICT,
    severity VARCHAR(16) NOT NULL CHECK (severity IN ('low', 'moderate', 'high', 'critical')),
    title VARCHAR(180) NOT NULL,
    trigger_evidence TEXT NOT NULL,
    recommended_action TEXT NOT NULL,
    status VARCHAR(28) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'assigned_followup', 'reviewed_actioned', 'dismissed_clinician')),
    reviewed_by_id UUID REFERENCES users(id) ON DELETE SET NULL,
    review_notes TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS follow_up_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID NOT NULL REFERENCES patients(id) ON DELETE RESTRICT,
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    preventive_alert_id UUID REFERENCES preventive_alerts(id) ON DELETE SET NULL,
    assigned_to_id UUID REFERENCES users(id) ON DELETE SET NULL,
    task_type VARCHAR(32) NOT NULL CHECK (task_type IN (
        'immunisation_defaulter', 'missed_anc', 'missed_appointment', 'chronic_disease_review', 'abnormal_lab_followup', 'referral_tracking'
    )),
    priority VARCHAR(16) NOT NULL DEFAULT 'normal' CHECK (priority IN ('high', 'normal', 'low')),
    reason TEXT NOT NULL,
    due_date DATE NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'unreachable')),
    outcome_notes TEXT NOT NULL DEFAULT '',
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS health_education_articles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(120) NOT NULL UNIQUE,
    category VARCHAR(32) NOT NULL CHECK (category IN (
        'maternal_health', 'child_nutrition', 'immunisation', 'malaria_prevention', 'family_planning', 'hygiene_sanitation', 'chronic_disease', 'emergency_guidance'
    )),
    title_en VARCHAR(180) NOT NULL,
    summary_en TEXT NOT NULL,
    body_en TEXT NOT NULL,
    title_ebira VARCHAR(180) NOT NULL DEFAULT '',
    summary_ebira TEXT NOT NULL DEFAULT '',
    body_ebira TEXT NOT NULL DEFAULT '',
    ebira_translation_validated BOOLEAN NOT NULL DEFAULT FALSE,
    validated_by VARCHAR(140) NOT NULL DEFAULT '',
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    patient_id UUID REFERENCES patients(id) ON DELETE CASCADE,
    recipient_user_id UUID REFERENCES users(id) ON DELETE CASCADE,
    channel VARCHAR(16) NOT NULL CHECK (channel IN ('sms', 'email', 'in_app')),
    language VARCHAR(16) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'ebira')),
    notification_type VARCHAR(32) NOT NULL,
    subject VARCHAR(160) NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    delivery_status VARCHAR(20) NOT NULL DEFAULT 'queued' CHECK (delivery_status IN ('queued', 'sent', 'delivered', 'failed', 'read')),
    sent_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS patient_feedback (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID NOT NULL REFERENCES facilities(id) ON DELETE RESTRICT,
    patient_id UUID REFERENCES patients(id) ON DELETE SET NULL,
    is_anonymous BOOLEAN NOT NULL DEFAULT FALSE,
    waiting_time_rating SMALLINT NOT NULL CHECK (waiting_time_rating BETWEEN 1 AND 5),
    staff_responsiveness_rating SMALLINT NOT NULL CHECK (staff_responsiveness_rating BETWEEN 1 AND 5),
    medicine_availability_rating SMALLINT NOT NULL CHECK (medicine_availability_rating BETWEEN 1 AND 5),
    cleanliness_rating SMALLINT NOT NULL CHECK (cleanliness_rating BETWEEN 1 AND 5),
    accessibility_rating SMALLINT NOT NULL CHECK (accessibility_rating BETWEEN 1 AND 5),
    overall_rating SMALLINT NOT NULL CHECK (overall_rating BETWEEN 1 AND 5),
    comments TEXT NOT NULL DEFAULT '',
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ----------------------------------------------------------------------------
-- 11. TAMPER-EVIDENT AUDIT TRAIL & PERFORMANCE EVALUATION TELEMETRY
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    sequence_no BIGSERIAL UNIQUE,
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_role VARCHAR(32) NOT NULL DEFAULT 'anonymous',
    facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
    action VARCHAR(64) NOT NULL,
    entity_type VARCHAR(64) NOT NULL,
    entity_id VARCHAR(64) NOT NULL DEFAULT '',
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    ip_address VARCHAR(64) NOT NULL DEFAULT '',
    user_agent VARCHAR(255) NOT NULL DEFAULT '',
    prev_hash CHAR(64) NOT NULL,
    record_hash CHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity ON audit_logs (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor ON audit_logs (actor_user_id, created_at DESC);

-- Prevent modification or deletion of tamper-evident audit records
CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER LANGUAGE plpgsql AS $$
BEGIN
    RAISE EXCEPTION 'Tamper-evident audit_logs are append-only and cannot be modified or deleted.';
END;
$$;

DROP TRIGGER IF EXISTS trg_immutable_audit_logs ON audit_logs;
CREATE TRIGGER trg_immutable_audit_logs
    BEFORE UPDATE OR DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_log_mutation();

CREATE TABLE IF NOT EXISTS workflow_timings (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    facility_id UUID REFERENCES facilities(id) ON DELETE SET NULL,
    actor_role VARCHAR(32) NOT NULL DEFAULT '',
    metric_name VARCHAR(48) NOT NULL CHECK (metric_name IN (
        'patient_registration_ms', 'record_retrieval_ms', 'qr_lookup_ms', 'offline_sync_ms', 'api_response_ms'
    )),
    duration_ms INTEGER NOT NULL CHECK (duration_ms >= 0),
    success BOOLEAN NOT NULL DEFAULT TRUE,
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
