export type ImmunisationRecordItem = {
  id: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  patient_ward: string;
  vaccine_schedule: string;
  vaccine_code: string;
  vaccine_name: string;
  milestone_label: string;
  due_date: string;
  date_administered: string | null;
  batch_number_text: string;
  status: "scheduled" | "administered" | "overdue" | "contraindicated";
  aefi_observed: boolean;
  notes: string;
  administered_by_name: string;
  caregiver_phone: string;
};

export type ChildProfileItem = {
  id: string;
  patient_number: string;
  full_name: string;
  date_of_birth: string;
  sex: string;
  ward: string;
  caregiver_name: string;
  caregiver_phone: string;
  latest_nutrition_status: string;
  latest_weight_kg: number | null;
  immunisations: ImmunisationRecordItem[];
};

export type ChildrenRegistryResponse = {
  deidentified_mode: boolean;
  under_five_count: number;
  overdue_doses_count?: number;
  administered_doses_count?: number;
  results: ChildProfileItem[];
};

export type DefaulterTaskItem = {
  id: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  patient_ward: string;
  assigned_to_name: string;
  task_type: string;
  priority: string;
  reason: string;
  due_date: string;
  status: string;
  outcome_notes: string;
  completed_at: string | null;
};

export type DefaultersResponse = {
  overdue_vaccines: ImmunisationRecordItem[];
  follow_up_tasks: DefaulterTaskItem[];
};
