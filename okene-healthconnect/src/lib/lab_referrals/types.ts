export type LabRequestItem = {
  id: string;
  visit: string | null;
  patient: string;
  patient_number: string;
  patient_name: string;
  facility: string;
  facility_name: string;
  facility_has_lab: boolean;
  requested_by_name: string;
  test_code: string;
  test_name: string;
  priority: "urgent" | "routine";
  status: string;
  status_label: string;
  external_lab_facility: string;
  clinical_indication: string;
  requested_at: string;
  result: {
    id: string;
    result_value: string;
    unit: string;
    reference_range: string;
    is_abnormal: boolean;
    interpretation_notes: string;
    recorded_by_name: string;
    recorded_at: string;
  } | null;
};

export type LabRequestsResponse = {
  deidentified_mode: boolean;
  pending_count: number;
  completed_count?: number;
  abnormal_count: number;
  results: LabRequestItem[];
};

export type ReferralItem = {
  id: string;
  referral_number: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  patient_sex: string;
  patient_dob: string;
  patient_phone: string;
  source_facility: string;
  source_facility_name: string;
  destination_facility: string;
  destination_facility_name: string;
  referred_by_name: string;
  urgency: "emergency" | "urgent" | "routine";
  urgency_label: string;
  reason_for_referral: string;
  provisional_diagnosis: string;
  clinical_summary: string;
  pre_referral_treatment: string;
  status: string;
  status_label: string;
  rejection_reason?: string;
  referred_at: string;
  accepted_at?: string | null;
  attended_at: string | null;
  closed_at?: string | null;
  counter_referral: {
    id: string;
    receiving_clinician_name: string;
    final_diagnosis: string;
    treatment_provided: string;
    phc_follow_up_plan: string;
    outcome_status: string;
    recorded_at: string;
  } | null;
};

export type ReferralsResponse = {
  deidentified_mode: boolean;
  total_referrals: number;
  completed_counter_referrals?: number;
  did_not_attend_count?: number;
  results: ReferralItem[];
};
