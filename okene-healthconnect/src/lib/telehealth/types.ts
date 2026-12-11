export type TelehealthSessionItem = {
  id: string;
  visit_number: string;
  patient: string;
  patient_name: string;
  patient_number: string;
  facility: string;
  facility_name: string;
  clinician_name: string;
  chief_complaint: string;
  clinical_assessment: string;
  treatment_plan: string;
  consultation_started_at: string;
  consultation_ended_at: string | null;
  messages_count: number;
  latest_message: string;
};

export type TelehealthMessageItem = {
  id: string;
  visit: string;
  sender_name: string;
  sender_role: string;
  mode: "text" | "audio_note" | "video_summary";
  mode_label: string;
  message_text: string;
  created_at: string;
};
