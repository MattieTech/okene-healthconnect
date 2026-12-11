export type PatientListItem = {
  id: string;
  patient_number: string;
  qr_token: string;
  full_name: string;
  first_name: string;
  last_name: string;
  date_of_birth: string;
  age_years: number;
  sex: "female" | "male";
  phone: string;
  ward: string;
  community: string;
  blood_group: string;
  genotype: string;
  preferred_language: "en" | "ebira";
  is_vulnerable_priority: boolean;
  is_synthetic_demo: boolean;
  primary_facility: string;
  primary_facility_name: string;
  active_allergy_count: number | null;
  created_at: string;
};

export type DuplicateCandidate = {
  id: string;
  patient_number: string;
  full_name: string;
  date_of_birth: string;
  sex: string;
  phone: string;
  ward: string;
  primary_facility_name: string;
  confidence_score: number;
  match_reasons: string[];
};

export type PatientContactItem = {
  id: string;
  contact_type: "next_of_kin" | "emergency" | "caregiver";
  full_name: string;
  relationship: string;
  phone: string;
  address: string;
  receives_sms_reminders: boolean;
  is_primary: boolean;
  created_at: string;
};

export type PatientConsentItem = {
  id: string;
  consent_type: string;
  consent_label: string;
  granted: boolean;
  notes: string;
  granted_at: string;
  revoked_at: string | null;
};

export type PatientAllergyItem = {
  id: string;
  allergen: string;
  category: string;
  severity: "mild" | "moderate" | "severe" | "life_threatening";
  reaction: string;
  is_active: boolean;
  recorded_by_name: string;
  created_at: string;
};

export type PatientMedicalHistoryItem = {
  id: string;
  condition_name: string;
  category: string;
  diagnosis_date: string | null;
  status: string;
  sensitivity_level: "standard" | "restricted";
  notes: string;
  recorded_by_name: string;
  created_at: string;
};

export type PatientEhrRecord = {
  id: string;
  patient_number: string;
  qr_token: string;
  qr_svg_data_uri: string;
  first_name: string;
  middle_name: string;
  last_name: string;
  full_name: string;
  date_of_birth: string;
  dob_estimated: boolean;
  age_years: number;
  sex: "female" | "male";
  phone: string;
  email: string;
  ward: string;
  community: string;
  address: string;
  blood_group: string;
  genotype: string;
  preferred_language: "en" | "ebira";
  bhcpf_enrolment_id: string;
  is_vulnerable_priority: boolean;
  is_synthetic_demo: boolean;
  primary_facility: {
    id: string;
    code: string;
    name: string;
    ward: string;
    phone: string;
  };
  contacts: PatientContactItem[];
  consents: PatientConsentItem[];
  appointments: {
    id: string;
    scheduled_date: string;
    scheduled_time: string | null;
    service_name: string;
    facility_name: string;
    priority_tier: string;
    queue_token: string;
    status: string;
    reason: string;
  }[];
  clinical_access_granted: boolean;
  sensitive_access_granted: boolean;
  created_at: string;
  clinical_summary: {
    allergies: PatientAllergyItem[];
    medical_histories: PatientMedicalHistoryItem[];
    preventive_alerts: {
      id: string;
      severity: string;
      title: string;
      trigger_evidence: string;
      recommended_action: string;
      status: string;
      created_at: string;
    }[];
    visits: {
      id: string;
      visit_number: string;
      visit_type: string;
      facility_name: string;
      attending_staff_name: string;
      chief_complaint: string;
      clinical_assessment: string;
      treatment_plan: string;
      outcome: string;
      consultation_started_at: string;
      follow_up_date: string | null;
      vital_signs: {
        id: string;
        systolic_bp: number | null;
        diastolic_bp: number | null;
        temperature_c: number | null;
        pulse_bpm: number | null;
        weight_kg: number | null;
        blood_glucose_mmol: number | null;
        is_abnormal: boolean;
      }[];
      diagnoses: {
        id: string;
        icd_code: string;
        disease_category: string;
        certainty: string;
        title: string;
        is_chronic_enrolled: boolean;
        next_review_date: string | null;
      }[];
    }[];
    prescriptions: {
      id: string;
      status: string;
      facility_name: string;
      prescribed_by_name: string;
      prescribed_at: string;
      items: {
        drug_name: string;
        dosage_instruction: string;
        frequency: string;
        duration_days: number;
        quantity_prescribed: number;
        quantity_dispensed: number;
      }[];
    }[];
    anc_episodes: {
      id: string;
      gravida: number;
      para: number;
      lmp_date: string;
      edd_date: string;
      risk_level: string;
      status: string;
      visits_count: number;
    }[];
    immunisations: {
      id: string;
      vaccine_code: string;
      vaccine_name: string;
      milestone_label: string;
      due_date: string;
      date_administered: string | null;
      status: string;
    }[];
    lab_requests: {
      id: string;
      test_name: string;
      priority: string;
      status: string;
      requested_at: string;
      result_value: string | null;
      is_abnormal: boolean;
    }[];
    referrals: {
      id: string;
      referral_number: string;
      urgency: string;
      source_facility_name: string;
      destination_facility_name: string;
      provisional_diagnosis: string;
      status: string;
      referred_at: string;
    }[];
  } | null;
};
