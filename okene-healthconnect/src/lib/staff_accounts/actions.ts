"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type StaffActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_STAFF_STATE: StaffActionState = { status: "idle" };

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
        facility_id: facilityId || null,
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

export async function toggleStaffActiveAction(formData: FormData): Promise<void> {
  const id = getStr(formData, "staff_id");
  if (!id) return;
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return;

  await fetch(`${getBackendApiBaseUrl()}/auth/staff-accounts/${encodeURIComponent(id)}/toggle-active/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    body: JSON.stringify({}),
    cache: "no-store",
  }).catch(() => undefined);

  revalidatePath("/staff-accounts");
}
