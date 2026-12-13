"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type StaffActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function firstApiError(payload: Record<string, unknown> | null, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload.detail === "string" && payload.detail) return payload.detail;
  for (const val of Object.values(payload)) {
    if (Array.isArray(val) && typeof val[0] === "string") return val[0];
    if (typeof val === "string" && val.trim()) return val;
  }
  return fallback;
}

export async function createStaffAccountAction(
  _prev: StaffActionState,
  formData: FormData,
): Promise<StaffActionState> {
  void _prev;
  const email = getStr(formData, "email");
  const phone = getStr(formData, "phone");
  const firstName = getStr(formData, "first_name");
  const lastName = getStr(formData, "last_name");
  const role = getStr(formData, "role");
  const password = getStr(formData, "password");

  if (!email || !firstName || !lastName || !role || !password) {
    return { status: "error", message: "First name, last name, email, role, and password are required." };
  }

  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired — please sign in again." };

  const facilityId = getStr(formData, "facility_id");
  const assignmentScope = getStr(formData, "assignment_scope") || "facility";
  const assignedLga = getStr(formData, "assigned_lga") || "Okene";
  const secondaryRoles = formData
    .getAll("secondary_roles")
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  const facilityIds = formData
    .getAll("facility_ids")
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0);

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/staff-accounts/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({
        email,
        phone: phone || undefined,
        first_name: firstName,
        last_name: lastName,
        role,
        secondary_roles: secondaryRoles,
        assignment_scope: assignmentScope,
        assigned_lga: assignedLga,
        facility_id: facilityId || null,
        facility_ids: facilityIds,
        assigned_ward: getStr(formData, "assigned_ward"),
        password,
        can_access_sensitive_clinical: formData.get("can_access_sensitive_clinical") === "on",
      }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not create staff account.") };
    }
    revalidatePath("/staff-accounts");
    return { status: "success", message: `Staff account created for ${firstName} ${lastName} (${email}).` };
  } catch {
    return { status: "error", message: "Backend API server unreachable." };
  }
}

export async function updateStaffAccountAction(
  _prev: StaffActionState,
  formData: FormData,
): Promise<StaffActionState> {
  void _prev;
  const id = getStr(formData, "staff_id");
  if (!id) return { status: "error", message: "Missing staff account ID." };

  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired — please sign in again." };

  const assignmentScope = getStr(formData, "assignment_scope") || "facility";
  const secondaryRoles = formData
    .getAll("secondary_roles")
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  const facilityIds = formData
    .getAll("facility_ids")
    .filter((v): v is string => typeof v === "string" && v.trim().length > 0);
  const password = getStr(formData, "password");

  const body: Record<string, unknown> = {
    first_name: getStr(formData, "first_name"),
    last_name: getStr(formData, "last_name"),
    email: getStr(formData, "email"),
    phone: getStr(formData, "phone") || null,
    role: getStr(formData, "role"),
    secondary_roles: secondaryRoles,
    assignment_scope: assignmentScope,
    assigned_lga: getStr(formData, "assigned_lga") || "Okene",
    facility_id: getStr(formData, "facility_id") || null,
    facility_ids: facilityIds,
    assigned_ward: getStr(formData, "assigned_ward"),
    can_access_sensitive_clinical: formData.get("can_access_sensitive_clinical") === "on",
  };
  if (password) {
    body.password = password;
  }

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/staff-accounts/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not update staff account.") };
    }
    revalidatePath("/staff-accounts");
    return { status: "success", message: "Staff account updated and saved to database." };
  } catch {
    return { status: "error", message: "Backend API server unreachable." };
  }
}

export async function deleteStaffAccountAction(
  _prev: StaffActionState,
  formData: FormData,
): Promise<StaffActionState> {
  void _prev;
  const id = getStr(formData, "staff_id");
  if (!id) return { status: "error", message: "Missing staff account ID." };

  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired — please sign in again." };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/staff-accounts/${encodeURIComponent(id)}/`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      return { status: "error", message: firstApiError(payload, "Could not delete staff account.") };
    }
    revalidatePath("/staff-accounts");
    return { status: "success", message: "Staff account permanently deleted." };
  } catch {
    return { status: "error", message: "Backend API server unreachable." };
  }
}

export async function toggleStaffActiveAction(
  _prev: StaffActionState,
  formData: FormData,
): Promise<StaffActionState> {
  void _prev;
  const id = getStr(formData, "staff_id");
  if (!id) return { status: "error", message: "Missing staff account ID." };
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired — please sign in again." };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/staff-accounts/${encodeURIComponent(id)}/toggle-active/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({}),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not update account status.") };
    }
    revalidatePath("/staff-accounts");
    return {
      status: "success",
      message: payload?.is_active ? "Staff account reactivated." : "Staff account deactivated and active sessions revoked.",
    };
  } catch {
    return { status: "error", message: "Backend API server unreachable." };
  }
}
