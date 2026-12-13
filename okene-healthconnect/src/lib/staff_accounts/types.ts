import type { AssignedFacilityItem } from "@/lib/auth/server";

export type StaffAccountItem = {
  id: string;
  email: string | null;
  phone: string | null;
  first_name: string;
  last_name: string;
  role: string;
  role_label: string;
  secondary_roles?: string[];
  all_roles?: string[];
  roles_display?: { code: string; label: string }[];
  facility: string | null;
  facility_name: string | null;
  assigned_facilities?: AssignedFacilityItem[];
  assigned_facility_ids?: string[];
  assignment_scope?: "facility" | "multi_facility" | "lga_wide";
  assigned_lga?: string;
  assignment_label?: string;
  assigned_ward: string;
  can_access_sensitive_clinical: boolean;
  is_active: boolean;
};
