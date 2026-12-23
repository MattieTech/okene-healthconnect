import { routes } from "@/config/site";

/**
 * All 10 official User Roles specified in Section 5 & Section 6 of the HOD Software Development Guide.
 */
export const USER_ROLES = [
  "system_admin",
  "phc_admin",
  "clinician",
  "nurse_midwife",
  "chw",
  "pharmacist",
  "lab_personnel",
  "records_officer",
  "patient",
  "lga_supervisor",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const STAFF_ROLES: readonly UserRole[] = [
  "system_admin",
  "phc_admin",
  "clinician",
  "nurse_midwife",
  "chw",
  "pharmacist",
  "lab_personnel",
  "records_officer",
  "lga_supervisor",
] as const;

export const ROLE_LABELS: Record<UserRole, string> = {
  system_admin: "System Administrator",
  phc_admin: "PHC Administrator",
  clinician: "Medical Officer / Clinician",
  nurse_midwife: "Nurse / Midwife",
  chw: "Community Health Worker",
  pharmacist: "Pharmacist / Drug Dispenser",
  lab_personnel: "Laboratory Personnel",
  records_officer: "Medical Records Officer",
  patient: "Patient / Caregiver",
  lga_supervisor: "LGA Health Supervisor",
};

export const ROLE_RESPONSIBILITIES: Record<UserRole, string> = {
  system_admin: "Manage Okene healthcare centres, staff accounts, clinical workflows, and activity logs.",
  phc_admin: "Manage healthcare centre operations, service availability, stock approvals, and facility reports.",
  clinician: "Conduct patient consultations, record diagnoses, manage chronic care, prescribe medicines, and issue referrals.",
  nurse_midwife: "Record triage vitals, antenatal and postnatal care, family planning, child growth, and immunisations.",
  chw: "Register households in Okene wards, log home visits, run community screenings, and follow up on missed care.",
  pharmacist: "Manage medicine and vaccine stock, dispense prescriptions by earliest expiry, and monitor low-stock alerts.",
  lab_personnel: "Process laboratory test requests, record diagnostic results, and flag abnormal findings for doctors.",
  records_officer: "Register patients, verify existing records, issue QR health cards, and manage the waiting queue.",
  patient: "View your health summary and QR card, book appointments, read health guides, and share clinic feedback.",
  lga_supervisor: "Monitor Okene LGA healthcare performance, medicine availability, immunisation coverage, and service quality.",
};

export const ROLE_DASHBOARD_ROUTES: Record<UserRole, string> = {
  system_admin: routes.superAdminDashboard,
  phc_admin: routes.adminDashboard,
  clinician: routes.doctorDashboard,
  nurse_midwife: routes.nurseDashboard,
  chw: routes.chwDashboard,
  pharmacist: routes.pharmacistDashboard,
  lab_personnel: routes.labDashboard,
  records_officer: routes.recordsDashboard,
  patient: routes.patientDashboard,
  lga_supervisor: routes.supervisorDashboard,
};

export function isUserRole(value: unknown): value is UserRole {
  return typeof value === "string" && (USER_ROLES as readonly string[]).includes(value);
}

export function isStaffRole(role: UserRole): boolean {
  return (STAFF_ROLES as readonly UserRole[]).includes(role);
}

export function getDashboardForRole(role: UserRole): string {
  return ROLE_DASHBOARD_ROUTES[role];
}

type RouteRule = {
  prefix: string;
  allowedRoles: readonly UserRole[];
  loginPath: string;
};

export const PATIENT_REGISTRY_ROLES: readonly UserRole[] = [
  "records_officer",
  "nurse_midwife",
  "clinician",
  "pharmacist",
  "lab_personnel",
  "chw",
  "phc_admin",
] as const;

export const APPOINTMENT_STAFF_ROLES: readonly UserRole[] = [
  "records_officer",
  "nurse_midwife",
  "clinician",
  "phc_admin",
] as const;

export const CLINICAL_CARE_ROLES: readonly UserRole[] = [
  "clinician",
  "nurse_midwife",
] as const;

export const DISEASE_REGISTER_ROLES: readonly UserRole[] = [
  "clinician",
  "nurse_midwife",
  "lga_supervisor",
  "system_admin",
] as const;

export const CHILD_HEALTH_ROLES: readonly UserRole[] = [
  "clinician",
  "nurse_midwife",
  "chw",
  "lga_supervisor",
  "system_admin",
] as const;

export const PHARMACY_ROLES: readonly UserRole[] = [
  "pharmacist",
  "phc_admin",
  "lga_supervisor",
  "system_admin",
] as const;

export const LAB_ROLES: readonly UserRole[] = [
  "lab_personnel",
  "clinician",
  "nurse_midwife",
  "phc_admin",
  "lga_supervisor",
  "system_admin",
] as const;

export const REFERRAL_ROLES: readonly UserRole[] = [
  "clinician",
  "nurse_midwife",
  "records_officer",
  "phc_admin",
  "lga_supervisor",
  "system_admin",
] as const;

export const COMMUNITY_ROLES: readonly UserRole[] = [
  "chw",
  "nurse_midwife",
  "clinician",
  "records_officer",
  "phc_admin",
  "lga_supervisor",
  "system_admin",
] as const;

export const ANALYTICS_ROLES: readonly UserRole[] = [
  "clinician",
  "nurse_midwife",
  "chw",
  "pharmacist",
  "records_officer",
  "phc_admin",
  "lga_supervisor",
  "system_admin",
] as const;

export const TELEHEALTH_ROLES: readonly UserRole[] = [
  "patient",
  "clinician",
  "nurse_midwife",
  "phc_admin",
  "lga_supervisor",
  "system_admin",
] as const;

export const STAFF_MANAGEMENT_ROLES: readonly UserRole[] = [
  "system_admin",
  "phc_admin",
] as const;

/**
 * Authoritative mapping of protected URL prefixes to server-verified HOD roles.
 */
export const PROTECTED_ROUTE_RULES: readonly RouteRule[] = [
  { prefix: "/patients", allowedRoles: PATIENT_REGISTRY_ROLES, loginPath: routes.staffLogin },
  { prefix: "/appointments", allowedRoles: APPOINTMENT_STAFF_ROLES, loginPath: routes.staffLogin },
  { prefix: "/consultations", allowedRoles: CLINICAL_CARE_ROLES, loginPath: routes.staffLogin },
  { prefix: "/maternal", allowedRoles: DISEASE_REGISTER_ROLES, loginPath: routes.staffLogin },
  { prefix: "/child-health", allowedRoles: CHILD_HEALTH_ROLES, loginPath: routes.staffLogin },
  { prefix: "/pharmacy", allowedRoles: PHARMACY_ROLES, loginPath: routes.staffLogin },
  { prefix: "/laboratory", allowedRoles: LAB_ROLES, loginPath: routes.staffLogin },
  { prefix: "/referrals", allowedRoles: REFERRAL_ROLES, loginPath: routes.staffLogin },
  { prefix: "/community", allowedRoles: COMMUNITY_ROLES, loginPath: routes.staffLogin },
  { prefix: "/education", allowedRoles: USER_ROLES, loginPath: routes.login },
  { prefix: "/offline-sync", allowedRoles: STAFF_ROLES, loginPath: routes.staffLogin },
  { prefix: "/analytics", allowedRoles: ANALYTICS_ROLES, loginPath: routes.staffLogin },
  { prefix: "/telehealth", allowedRoles: TELEHEALTH_ROLES, loginPath: routes.login },
  { prefix: "/staff-accounts", allowedRoles: STAFF_MANAGEMENT_ROLES, loginPath: routes.staffLogin },
  { prefix: "/audit-logs", allowedRoles: STAFF_MANAGEMENT_ROLES, loginPath: routes.staffLogin },
  { prefix: "/settings", allowedRoles: USER_ROLES, loginPath: routes.login },
  { prefix: "/disease-management", allowedRoles: DISEASE_REGISTER_ROLES, loginPath: routes.staffLogin },
  { prefix: "/patient", allowedRoles: ["patient"], loginPath: routes.login },
  { prefix: "/doctor", allowedRoles: ["clinician"], loginPath: routes.staffLogin },
  { prefix: "/nurse", allowedRoles: ["nurse_midwife"], loginPath: routes.staffLogin },
  { prefix: "/chw", allowedRoles: ["chw"], loginPath: routes.staffLogin },
  { prefix: "/pharmacist", allowedRoles: ["pharmacist"], loginPath: routes.staffLogin },
  { prefix: "/lab", allowedRoles: ["lab_personnel"], loginPath: routes.staffLogin },
  { prefix: "/records", allowedRoles: ["records_officer"], loginPath: routes.staffLogin },
  { prefix: "/admin", allowedRoles: ["phc_admin"], loginPath: routes.staffLogin },
  { prefix: "/supervisor", allowedRoles: ["lga_supervisor"], loginPath: routes.staffLogin },
  { prefix: "/super-admin", allowedRoles: ["system_admin"], loginPath: routes.staffLogin },
  { prefix: "/staff/dashboard", allowedRoles: STAFF_ROLES, loginPath: routes.staffLogin },
] as const;

export function findProtectedRouteRule(pathname: string): RouteRule | null {
  if (pathname === routes.staffLogin || pathname.startsWith(`${routes.staffLogin}/`)) {
    return null;
  }
  for (const rule of PROTECTED_ROUTE_RULES) {
    if (pathname === rule.prefix || pathname.startsWith(`${rule.prefix}/`)) {
      return rule;
    }
  }
  return null;
}

export function resolvePostLoginDestination(
  role: UserRole,
  rawNext?: string | null,
  onboardingNeeded = false,
): string {
  if (role === "patient" && onboardingNeeded) {
    return routes.patientOnboarding;
  }

  if (typeof rawNext === "string") {
    const trimmed = rawNext.trim();
    if (trimmed.startsWith("/") && !trimmed.startsWith("//") && !trimmed.startsWith("/\\")) {
      const pathname = trimmed.split("?")[0]?.split("#")[0] ?? trimmed;
      if (pathname.startsWith("/verify-card/") || pathname.startsWith("/v/")) {
        return trimmed;
      }
      const rule = findProtectedRouteRule(pathname);
      if (rule && rule.allowedRoles.includes(role)) {
        return trimmed;
      }
    }
  }

  return getDashboardForRole(role);
}
