export type ANCVisitItem = {
  id: string;
  anc_episode: string;
  contact_number: number;
  visit_date: string;
  gestational_age_weeks: number;
  systolic_bp: number;
  diastolic_bp: number;
  weight_kg: string;
  fundal_height_cm: string | null;
  fetal_heart_rate: number | null;
  fetal_presentation: string;
  oedema_present: boolean;
  urine_protein: string;
  urine_glucose: string;
  haemoglobin_g_dl: string | null;
  iptp_sp_given: boolean;
  tt_vaccine_given: boolean;
  iron_folate_dispensed: boolean;
  health_education_topics: string;
  risk_flags: string[];
  requires_clinician_review: boolean;
  next_appointment_date: string | null;
  clinical_notes: string;
  recorded_by_name: string;
};

export type PostnatalVisitItem = {
  id: string;
  anc_episode: string | null;
  mother_patient: string;
  mother_name: string;
  mother_number: string;
  visit_timing: string;
  timing_label: string;
  visit_date: string;
  maternal_bp: string;
  maternal_temp_c: string | null;
  uterine_involution_normal: boolean;
  breastfeeding_counselled: boolean;
  newborn_cord_status: string;
  newborn_weight_kg: string | null;
  notes: string;
  next_visit_date: string | null;
  recorded_by_name: string;
};

export type ANCEpisodeItem = {
  id: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  patient_phone: string;
  facility: string;
  facility_name: string;
  facility_has_delivery: boolean;
  gravida: number;
  para: number;
  lmp_date: string;
  edd_date: string;
  edd_calculation_method: string;
  previous_caesarean: boolean;
  obstetric_history_notes: string;
  risk_level: "low" | "moderate" | "high";
  risk_level_label: string;
  planned_delivery_facility: string | null;
  planned_delivery_facility_name: string;
  delivery_plan_notes: string;
  status: string;
  delivery_date: string | null;
  delivery_mode: string;
  delivery_outcome: string;
  anc_visits: ANCVisitItem[];
  postnatal_visits: PostnatalVisitItem[];
  created_at: string;
};

export type FamilyPlanningItem = {
  id: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  visit_date: string;
  counselling_provided: boolean;
  method_category: string;
  method_label: string;
  acceptor_type: string;
  next_follow_up_date: string | null;
  confidential_notes: string;
  recorded_by_name: string;
};

export type ANCEpisodesResponse = {
  deidentified_mode: boolean;
  active_pregnancies: number;
  high_risk_pregnancies: number;
  delivered_count?: number;
  results: ANCEpisodeItem[];
};
