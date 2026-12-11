import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type { PatientEhrRecord, PatientListItem } from "@/lib/patients/types";

async function getAccessToken(): Promise<string> {
  const store = await cookies();
  return store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
}

export async function fetchPatientDirectory(params: {
  q?: string;
  ward?: string;
  sex?: string;
  scope?: string;
} = {}): Promise<{ count: number; results: PatientListItem[]; error?: string }> {
  const token = await getAccessToken();
  if (!token) return { count: 0, results: [], error: "Not authenticated." };

  const search = new URLSearchParams();
  if (params.q?.trim()) search.set("q", params.q.trim());
  if (params.ward?.trim()) search.set("ward", params.ward.trim());
  if (params.sex?.trim()) search.set("sex", params.sex.trim());
  if (params.scope?.trim()) search.set("scope", params.scope.trim());

  const qs = search.toString();
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/${qs ? `?${qs}` : ""}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) {
      return { count: 0, results: [], error: "Unable to load patient directory for your role." };
    }
    return (await res.json()) as { count: number; results: PatientListItem[] };
  } catch {
    return { count: 0, results: [], error: "Backend API server is currently unreachable." };
  }
}

export async function fetchPatientEhrById(patientId: string): Promise<PatientEhrRecord | null> {
  const token = await getAccessToken();
  if (!token) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/${encodeURIComponent(patientId)}/`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as PatientEhrRecord;
  } catch {
    return null;
  }
}

export async function fetchMyPatientPortalRecords(): Promise<{
  own_record: PatientEhrRecord | null;
  dependents: PatientEhrRecord[];
} | null> {
  const token = await getAccessToken();
  if (!token) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/my-record/`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as { own_record: PatientEhrRecord | null; dependents: PatientEhrRecord[] };
  } catch {
    return null;
  }
}
