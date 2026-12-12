export type RecommendationRuleItem = {
  code: string;
  name: string;
  category: string;
  category_label: string;
  severity: string;
  severity_label: string;
  threshold_config: Record<string, number | string | boolean>;
  recommendation_template: string;
  approved_by_role: string;
  is_active: boolean;
  updated_at: string;
};

export type PreventiveAlertItem = {
  id: string;
  patient: string | null;
  patient_name: string;
  patient_number: string;
  facility: string;
  rule: string;
  rule_name: string;
  rule_category: string;
  severity: string;
  title: string;
  trigger_evidence: string;
  recommended_action: string;
  status: string;
  status_label: string;
  reviewed_by_name: string;
  review_notes: string;
  created_at: string;
  resolved_at: string | null;
};

export type PreventiveAlertsResponse = {
  deidentified_mode: boolean;
  open_count: number;
  reviewed_count: number;
  results: PreventiveAlertItem[];
};

export type MlReadinessResponse = {
  ml_gate: {
    model_name: string;
    labelled_samples_available: number;
    minimum_samples_required: number;
    ml_active: boolean;
    mode: "scikit_learn_calibrated" | "rule_based_fallback";
    governance_note: string;
    evaluation_metrics: Record<string, number | null> | null;
  };
  predictive_stock_alerts: Array<{
    drug_name: string;
    batch_number: string;
    facility_name: string;
    quantity_on_hand: number;
    daily_consumption_rate: number;
    estimated_days_to_stockout: number | null;
    risk_level: "critical" | "warning";
  }>;
};

export type OperationalReportResponse = {
  period: "daily" | "weekly" | "monthly" | "quarterly";
  start_date: string;
  end_date: string;
  scope: string;
  summary: {
    patients_registered: number;
    appointments_total: number;
    appointments_completed: number;
    appointments_missed: number;
    average_waiting_minutes: number;
    consultations_count: number;
    anc_active: number;
    immunisations_administered: number;
    immunisations_overdue: number;
    referrals_issued: number;
    counter_referrals_closed: number;
    low_stock_batches: number;
    followups_completed: number;
    followups_pending: number;
  };
  nhmis_rows: Array<{
    indicator: string;
    code: string;
    value: number;
  }>;
  facility_breakdown: Array<{
    facility_id: string;
    facility_name: string;
    ward: string;
    patients_count: number;
    appointments_period: number;
    consultations_period: number;
    low_stock_batches: number;
  }>;
};

export type FollowUpTaskItem = {
  id: string;
  patient: string;
  patient_name: string;
  patient_number: string;
  facility: string;
  assigned_to: string | null;
  assigned_to_name: string;
  task_type: string;
  task_type_label: string;
  priority: "high" | "normal" | "low";
  reason: string;
  due_date: string;
  status: "pending" | "in_progress" | "completed" | "unreachable";
  status_label: string;
  outcome_notes: string;
  is_overdue: boolean;
  completed_at: string | null;
  created_at: string;
};

export type FollowUpTasksResponse = {
  deidentified_mode: boolean;
  pending_count: number;
  overdue_count: number;
  completed_count: number;
  results: FollowUpTaskItem[];
};
