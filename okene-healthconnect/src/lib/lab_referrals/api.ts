import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type { FacilitySummary } from "@/lib/appointments/types";
import type { LabRequestsResponse, ReferralsResponse } from "@/lib/lab_referrals/types";

async function fetchAuthJson<T>(path: string): Promise<T | null> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchLabRequests(): Promise<LabRequestsResponse | null> {
  return fetchAuthJson<LabRequestsResponse>("/laboratory/requests/");
}

export async function fetchReferralsList(): Promise<ReferralsResponse | null> {
  return fetchAuthJson<ReferralsResponse>("/referrals/");
}

export async function fetchAllFacilitiesForReferral(): Promise<FacilitySummary[]> {
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/facilities/`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as FacilitySummary[];
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}
