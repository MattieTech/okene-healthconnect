import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routes } from "@/config/site";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";
import { getDashboardForRole, isUserRole, type UserRole } from "@/lib/auth/roles";

export type UserProfileSummary = {
  id: string;
  role: UserRole;
  roleLabel: string;
  firstName: string;
  lastName: string;
  email: string | null;
  phone: string | null;
  facilityId: string | null;
  facilityName: string | null;
  facilityWard: string | null;
  assignedWard: string;
  preferredWard: string;
  patientNumber: string | null;
  permissions: string[];
  onboardingCompleted: boolean;
  isActive: boolean;
};

type RawApiUser = {
  id: string;
  role: string;
  role_label?: string;
  first_name?: string;
  last_name?: string;
  email?: string | null;
  phone?: string | null;
  facility?: string | null;
  facility_name?: string | null;
  facility_ward?: string | null;
  assigned_ward?: string;
  preferred_ward?: string;
  patient_number?: string | null;
  permissions?: string[];
  onboarding_completed?: boolean;
  is_active?: boolean;
};

export function mapApiUserToSummary(raw: RawApiUser): UserProfileSummary | null {
  if (!raw || !isUserRole(raw.role)) {
    return null;
  }
  return {
    id: raw.id,
    role: raw.role,
    roleLabel: raw.role_label ?? raw.role,
    firstName: raw.first_name ?? "",
    lastName: raw.last_name ?? "",
    email: raw.email ?? null,
    phone: raw.phone ?? null,
    facilityId: raw.facility ?? null,
    facilityName: raw.facility_name ?? null,
    facilityWard: raw.facility_ward ?? null,
    assignedWard: raw.assigned_ward ?? "",
    preferredWard: raw.preferred_ward ?? "",
    patientNumber: raw.patient_number ?? null,
    permissions: Array.isArray(raw.permissions) ? raw.permissions : [],
    onboardingCompleted: Boolean(raw.onboarding_completed),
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

  if (!allowedRoles.includes(profile.role)) {
    redirect(getDashboardForRole(profile.role));
  }

  return profile;
}
