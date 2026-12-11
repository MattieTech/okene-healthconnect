import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type { StaffAccountItem } from "@/lib/staff_accounts/types";

export async function fetchStaffAccounts(): Promise<StaffAccountItem[]> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return [];
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/staff-accounts/`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as StaffAccountItem[] | { results?: StaffAccountItem[] };
    if (Array.isArray(data)) return data;
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}
