export type StaffAccountItem = {
  id: string;
  email: string | null;
  phone: string | null;
  first_name: string;
  last_name: string;
  role: string;
  role_label: string;
  facility: string | null;
  facility_name: string | null;
  assigned_ward: string;
  can_access_sensitive_clinical: boolean;
  is_active: boolean;
};
