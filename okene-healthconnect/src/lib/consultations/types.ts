export type VitalSignItem = {
  id: string;
  visit: string | null;
  patient: string;
  patient_number: string;
  patient_name: string;
  recorded_by_name: string;
  systolic_bp: number | null;
  diastolic_bp: number | null;
  temperature_c: string | null;
  pulse_bpm: number | null;
  respiratory_rate: number | null;
  spo2_pct: number | null;
  weight_kg: string | null;
  height_cm: string | null;
  muac_cm: string | null;
  blood_glucose_mmol: string | null;
  glucose_context: string;
  is_abnormal: boolean;
  abnormal_flags: string[];
  recorded_at: string;
};

export type DiagnosisItem = {
  id: string;
  visit: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  facility_name: string;
  diagnosed_by_name: string;
  icd_code: string;
  disease_category: string;
  category_label: string;
  certainty: "provisional" | "confirmed";
  title: string;
  clinical_notes: string;
  is_chronic_enrolled: boolean;
  medication_adherence: string;
  next_review_date: string | null;
  is_review_overdue: boolean;
  sensitivity_level: "standard" | "restricted";
  created_at: string;
};

export type VisitItem = {
  id: string;
  visit_number: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  facility: string;
  facility_name: string;
  appointment: string | null;
  attending_staff_name: string;
  visit_type: string;
  visit_type_label: string;
  sensitivity_level: string;
  chief_complaint: string;
  history_of_present_illness: string;
  physical_examination: string;
  clinical_assessment: string;
  treatment_plan: string;
  follow_up_date: string | null;
  outcome: string;
  outcome_label: string;
  consultation_started_at: string;
  consultation_ended_at: string | null;
  vital_signs: VitalSignItem[];
  diagnoses: DiagnosisItem[];
  prescriptions: {
    id: string;
    status: string;
    clinical_notes: string;
    items: {
      drug_name: string;
      dosage_instruction: string;
      frequency: string;
      duration_days: number;
      quantity_prescribed: number;
    }[];
  }[];
};

export type FormularyDrug = {
  id: string;
  code: string;
  generic_name: string;
  category: string;
  dosage_form: string;
  strength: string;
  unit: string;
  display_label: string;
};

export type DiseaseRegisterResponse = {
  deidentified_mode: boolean;
  category_counts: { disease_category: string; total: number }[];
  total_cases: number;
  results: DiagnosisItem[];
};

export type ChronicMonitoringResponse = {
  patient: {
    id: string;
    patient_number: string;
    full_name: string;
    sex: string;
    date_of_birth: string;
    ward: string;
  };
  overdue_for_review: boolean;
  bp_series: {
    date: string;
    recorded_at: string;
    systolic_bp: number;
    diastolic_bp: number;
    is_abnormal: boolean;
  }[];
  glucose_series: {
    date: string;
    recorded_at: string;
    glucose_mmol: number;
    context: string;
    is_abnormal: boolean;
  }[];
  weight_series: {
    date: string;
    weight_kg: number;
    height_cm: number | null;
    bmi: number | null;
  }[];
  diagnoses: {
    id: string;
    disease_category: string;
    category_label: string;
    icd_code: string;
    title: string;
    certainty: string;
    is_chronic_enrolled: boolean;
    medication_adherence: string;
    next_review_date: string | null;
    is_review_overdue: boolean;
    diagnosed_by_name: string;
    recorded_at: string;
  }[];
  preventive_alerts: {
    id: string;
    severity: string;
    title: string;
    trigger_evidence: string;
    recommended_action: string;
    status: string;
    created_at: string;
  }[];
};
