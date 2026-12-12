export type PeerPresence = {
  is_online: boolean;
  last_active_at: string | null;
  status_text: string;
};

export type TelehealthSessionItem = {
  id: string;
  visit_number: string;
  patient: string;
  patient_name: string;
  patient_number: string;
  facility: string;
  facility_name: string;
  clinician_id?: string;
  clinician_name: string;
  chief_complaint: string;
  clinical_assessment: string;
  treatment_plan: string;
  consultation_started_at: string;
  consultation_ended_at: string | null;
  messages_count: number;
  unread_count?: number;
  latest_message: string;
  latest_message_at?: string;
  peer_presence?: PeerPresence;
};

export type TelehealthMessageItem = {
  id: string;
  visit: string;
  sender_id: string;
  sender_name: string;
  sender_role: string;
  mode: "text" | "audio_note" | "attachment" | "video_summary" | "call_log";
  mode_label: string;
  message_text: string;
  client_message_id?: string | null;
  attachment_name?: string;
  attachment_mime?: string;
  attachment_size?: number | null;
  attachment_url?: string | null;
  audio_duration_seconds?: number | null;
  delivered_at?: string | null;
  read_at?: string | null;
  created_at: string;
};

export type TelehealthCallItem = {
  id: string;
  visit: string;
  visit_number?: string;
  facility_name?: string;
  caller_id: string;
  caller_name: string;
  caller_role?: string;
  callee_id: string | null;
  call_type: "audio" | "video";
  status: "ringing" | "active" | "ended" | "rejected" | "missed" | "failed";
  offer_sdp: string;
  answer_sdp: string;
  caller_ice_candidates: RTCIceCandidateInit[];
  callee_ice_candidates: RTCIceCandidateInit[];
  started_at: string;
  answered_at: string | null;
  ended_at: string | null;
};

export type TelehealthThreadPayload = {
  session: TelehealthSessionItem;
  messages: TelehealthMessageItem[];
  peer_presence?: PeerPresence;
  active_call?: TelehealthCallItem | null;
};
