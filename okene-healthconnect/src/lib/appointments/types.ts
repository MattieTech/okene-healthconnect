export type FacilitySummary = {
  id: string;
  code: string;
  name: string;
  ward: string;
  facility_tier: string;
  facility_tier_label: string;
  has_laboratory: boolean;
  has_delivery_services: boolean;
  has_pharmacy: boolean;
  has_immunisation: boolean;
  has_telehealth: boolean;
  has_hiv_tb_services: boolean;
  is_referral_destination: boolean;
  capabilities: string[];
};

export type ServiceCatalogueItem = {
  id: string;
  code: string;
  name: string;
  category: string;
  category_label: string;
  queue_prefix: string;
  default_duration_mins: number;
  requires_capability: string;
  description: string;
};

export type AppointmentItem = {
  id: string;
  patient: string;
  patient_number: string;
  patient_name: string;
  patient_sex: string;
  patient_dob: string;
  patient_is_vulnerable: boolean;
  facility: string;
  facility_name: string;
  facility_ward: string;
  service: string;
  service_name: string;
  service_category: string;
  assigned_clinician: string | null;
  assigned_clinician_name: string;
  scheduled_date: string;
  scheduled_time: string | null;
  booking_channel: string;
  priority_tier: "emergency" | "vulnerable" | "scheduled" | "walk_in";
  priority_label: string;
  queue_number: number | null;
  queue_token: string;
  queue_position: number | null;
  reason: string;
  voice_transcript: string;
  has_voice_recording: boolean;
  voice_recording_url: string | null;
  voice_recording_mime: string;
  voice_recording_size: number | null;
  voice_duration_seconds: number | null;
  status:
    | "scheduled"
    | "checked_in"
    | "triaged"
    | "in_consultation"
    | "completed"
    | "rescheduled"
    | "cancelled"
    | "missed";
  status_label: string;
  checked_in_at: string | null;
  triage_completed_at: string | null;
  consultation_started_at: string | null;
  consultation_ended_at: string | null;
  waiting_minutes: number | null;
  consultation_minutes: number | null;
  current_wait_minutes: number | null;
  cancellation_reason: string;
  rescheduled_from: string | null;
  created_at: string;
};

export type QueueStats = {
  total_booked: number;
  waiting: number;
  in_consultation: number;
  expected_arrivals: number;
  completed: number;
  missed: number;
  cancelled: number;
  rescheduled: number;
  average_wait_minutes: number | null;
  average_consultation_minutes: number | null;
  longest_current_wait_minutes: number | null;
  measured_wait_samples: number;
};

export type StaffQueueBoardResponse = {
  mode: "staff";
  date: string;
  facility: { id: string; name: string; ward: string } | null;
  stats: QueueStats | null;
  now_serving: AppointmentItem[];
  waiting_queue: AppointmentItem[];
};

export type PublicQueueBoardResponse = {
  mode: "public_display";
  date: string;
  facility: { id: string; name: string; ward: string } | null;
  stats: {
    waiting: number;
    in_consultation: number;
    average_wait_minutes: number | null;
  } | null;
  now_serving: {
    queue_token: string;
    service_name: string;
    priority_tier: string;
  }[];
  waiting_queue: {
    position: number;
    queue_token: string;
    service_name: string;
    priority_tier: string;
    status: string;
  }[];
};
