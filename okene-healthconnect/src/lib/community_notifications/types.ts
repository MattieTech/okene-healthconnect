export type HouseholdItem = {
  id: string;
  household_code: string;
  facility: string;
  facility_name: string;
  registered_by_name: string;
  ward: string;
  community: string;
  head_of_household_name: string;
  phone: string;
  address_landmark: string;
  has_treated_mosquito_nets: boolean;
  water_source: string;
  sanitation_type: string;
  visits_count: number;
  created_at: string;
};

export type HouseholdsResponse = {
  deidentified_mode: boolean;
  total_households: number;
  mosquito_net_coverage_pct: number;
  total_visits: number;
  results: HouseholdItem[];
};

export type CommunityOutreachItem = {
  id: string;
  facility: string;
  facility_name: string;
  lead_chw_name: string;
  ward: string;
  community: string;
  activity_type: string;
  activity_type_label: string;
  title: string;
  scheduled_date: string;
  status: string;
  status_label: string;
  participants_count: number;
  screened_count: number;
  referrals_generated: number;
  summary_notes: string;
  created_at: string;
};

export type OutreachesResponse = {
  scheduled_count: number;
  completed_count: number;
  total_screened: number;
  results: CommunityOutreachItem[];
};

export type HouseholdVisitItem = {
  id: string;
  household: string;
  household_code: string;
  head_of_household_name: string;
  ward: string;
  chw_name: string;
  visit_date: string;
  purpose: string;
  pregnant_women_identified: number;
  under_five_children_checked: number;
  findings: string;
  follow_up_required: boolean;
  created_at: string;
};

export type HouseholdVisitsResponse = {
  deidentified_mode: boolean;
  total_visits: number;
  results: HouseholdVisitItem[];
};

export type HealthEducationArticleItem = {
  id: string;
  slug: string;
  category: string;
  category_label: string;
  title_en: string;
  summary_en: string;
  body_en: string;
  ebira_available: boolean;
  validated_by: string;
  title_ebira: string;
  summary_ebira: string;
  body_ebira: string;
  is_published: boolean;
  created_at: string;
};

export type NotificationItem = {
  id: string;
  patient: string | null;
  patient_name: string;
  channel: "sms" | "email" | "in_app";
  channel_label: string;
  language: "en" | "ebira";
  notification_type: string;
  subject: string;
  message: string;
  delivery_status: string;
  status_label: string;
  sent_at: string | null;
  created_at: string;
};

export type FeedbackReportResponse = {
  total_responses: number;
  averages: {
    waiting_time: number;
    staff_responsiveness: number;
    medicine_availability: number;
    cleanliness: number;
    accessibility: number;
    overall: number;
  };
  results: Array<{
    id: string;
    facility: string;
    facility_name: string;
    is_anonymous: boolean;
    waiting_time_rating: number;
    staff_responsiveness_rating: number;
    medicine_availability_rating: number;
    cleanliness_rating: number;
    accessibility_rating: number;
    overall_rating: number;
    comments: string;
    submitted_at: string;
  }>;
};
