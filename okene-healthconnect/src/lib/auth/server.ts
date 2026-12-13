import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routes } from "@/config/site";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";
import { getDashboardForRole, isUserRole, type UserRole } from "@/lib/auth/roles";

export type AssignedFacilityItem = {
  id: string;
  name: string;
  ward: string;
  lga: string;
};

export type GuidedTourStatus = "not_started" | "in_progress" | "completed" | "skipped";

export type GuidedTourRoleProgress = {
  status: GuidedTourStatus;
  current_step: number;
  total_steps?: number;
  completed_at?: string | null;
  skipped_at?: string | null;
  updated_at?: string;
};

export type GuidedTourProgressMap = Partial<Record<UserRole, GuidedTourRoleProgress>>;

export type UserProfileSummary = {
  id: string;
  role: UserRole;
  roleLabel: string;
  secondaryRoles: UserRole[];
  allRoles: UserRole[];
  rolesDisplay: { code: string; label: string }[];
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  facilityId: string | null;
  facilityName: string | null;
  facilityWard: string | null;
  assignedFacilities: AssignedFacilityItem[];
  assignmentScope: "facility" | "multi_facility" | "lga_wide";
  assignedLga: string;
  assignmentLabel: string;
  assignedWard: string;
  preferredWard: string;
  patientNumber: string | null;
  permissions: string[];
  onboardingCompleted: boolean;
  guidedTourProgress: GuidedTourProgressMap;
  isActive: boolean;
};

type RawApiUser = {
  id: string;
  role: string;
  role_label?: string;
  secondary_roles?: string[];
  all_roles?: string[];
  roles_display?: { code: string; label: string }[];
  first_name?: string;
  last_name?: string;
  email?: string | null;
  phone?: string | null;
  facility?: string | null;
  facility_name?: string | null;
  facility_ward?: string | null;
  assigned_facilities?: AssignedFacilityItem[];
  assignment_scope?: string;
  assigned_lga?: string;
  assignment_label?: string;
  assigned_ward?: string;
  preferred_ward?: string;
  patient_number?: string | null;
  permissions?: string[];
  onboarding_completed?: boolean;
  guided_tour_progress?: Record<string, GuidedTourRoleProgress>;
  is_active?: boolean;
};

export function mapApiUserToSummary(raw: RawApiUser): UserProfileSummary | null {
  if (!raw || !isUserRole(raw.role)) {
    return null;
  }
  const secondaryRoles = Array.isArray(raw.secondary_roles)
    ? raw.secondary_roles.filter((r): r is UserRole => isUserRole(r) && r !== raw.role)
    : [];
  const allRoles = Array.isArray(raw.all_roles)
    ? raw.all_roles.filter((r): r is UserRole => isUserRole(r))
    : [raw.role, ...secondaryRoles];
  const scope =
    raw.assignment_scope === "multi_facility" || raw.assignment_scope === "lga_wide"
      ? raw.assignment_scope
      : "facility";

  return {
    id: raw.id,
    role: raw.role,
    roleLabel: raw.role_label ?? raw.role,
    secondaryRoles,
    allRoles: allRoles.length > 0 ? allRoles : [raw.role],
    rolesDisplay: Array.isArray(raw.roles_display) ? raw.roles_display : [{ code: raw.role, label: raw.role_label ?? raw.role }],
    firstName: raw.first_name ?? "",
    lastName: raw.last_name ?? "",
    email: raw.email ?? null,
    phone: raw.phone ?? null,
    facilityId: raw.facility ?? null,
    facilityName: raw.facility_name ?? null,
    facilityWard: raw.facility_ward ?? null,
    assignedFacilities: Array.isArray(raw.assigned_facilities) ? raw.assigned_facilities : [],
    assignmentScope: scope,
    assignedLga: raw.assigned_lga ?? "Okene",
    assignmentLabel: raw.assignment_label ?? raw.facility_name ?? "No Assigned Healthcare Centre",
    assignedWard: raw.assigned_ward ?? "",
    preferredWard: raw.preferred_ward ?? "",
    patientNumber: raw.patient_number ?? null,
    permissions: Array.isArray(raw.permissions) ? raw.permissions : [],
    onboardingCompleted: Boolean(raw.onboarding_completed),
    guidedTourProgress:
      raw.guided_tour_progress && typeof raw.guided_tour_progress === "object"
        ? (raw.guided_tour_progress as GuidedTourProgressMap)
        : {},
    isActive: raw.is_active ?? true,
  };
}

export async function fetchVerifiedProfileByToken(accessToken: string): Promise<UserProfileSummary | null> {
  if (!accessToken) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/me/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: RawApiUser };
    if (!data.user) return null;
    const summary = mapApiUserToSummary(data.user);
    if (!summary || !summary.isActive) return null;
    return summary;
  } catch {
    return null;
  }
}

export async function getCurrentAuthenticatedProfile(): Promise<UserProfileSummary | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  const profile = await fetchVerifiedProfileByToken(accessToken);
  if (profile) return profile;

  const refreshToken = cookieStore.get(REFRESH_TOKEN_COOKIE)?.value ?? "";
  if (!refreshToken) return null;

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh: refreshToken }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access?: string };
    if (!data.access) return null;
    return fetchVerifiedProfileByToken(data.access);
  } catch {
    return null;
  }
}

export type WorkspaceOverviewData = {
  role: string;
  scope_label: string;
  has_synthetic_demo_data?: boolean;
  is_synthetic_demo?: boolean;
  patient_card?: {
    patient_number: string;
    qr_token: string;
    full_name: string;
    ward: string;
    blood_group: string;
    genotype: string;
    preferred_language: string;
  } | null;
  metrics: { label: string; value: number; hint: string; href?: string }[];
  audit_integrity?: {
    valid: boolean;
    checked_records: number;
    head_hash?: string;
    broken_at_sequence?: number;
  } | null;
};

export async function fetchWorkspaceOverview(): Promise<WorkspaceOverviewData | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!accessToken) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/analytics/workspace-overview/`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as WorkspaceOverviewData;
  } catch {
    return null;
  }
}

/**
 * Server-side authorization guard for protected Server Components.
 */
export async function requireRole(
  allowedRoles: readonly UserRole[],
  options: { loginRedirect?: string; attemptedPath?: string } = {},
): Promise<UserProfileSummary> {
  const loginBase = options.loginRedirect ?? routes.login;
  const loginTarget = options.attemptedPath
    ? `${loginBase}?next=${encodeURIComponent(options.attemptedPath)}`
    : loginBase;

  const profile = await getCurrentAuthenticatedProfile();
  if (!profile) {
    redirect(loginTarget);
  }

  if (!profile.allRoles.some((r) => allowedRoles.includes(r))) {
    redirect(getDashboardForRole(profile.role));
  }

  return profile;
}
