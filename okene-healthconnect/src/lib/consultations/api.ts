import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type {
  ChronicMonitoringResponse,
  DiseaseRegisterResponse,
  FormularyDrug,
  VisitItem,
  VitalSignItem,
} from "@/lib/consultations/types";

async function getAccessToken(): Promise<string> {
  const store = await cookies();
  return store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
}

async function fetchAuthJson<T>(path: string): Promise<T | null> {
  const token = await getAccessToken();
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

export async function fetchVisitsList(q?: string): Promise<VisitItem[]> {
  const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  const data = await fetchAuthJson<{ results: VisitItem[] }>(`/consultations/visits/${qs}`);
  return data?.results ?? [];
}

export async function fetchRecentVitals(): Promise<VitalSignItem[]> {
  const data = await fetchAuthJson<{ results: VitalSignItem[] }>("/consultations/vitals/");
  return data?.results ?? [];
}

export async function fetchFormularyDrugs(): Promise<FormularyDrug[]> {
  const data = await fetchAuthJson<FormularyDrug[]>("/consultations/drugs/");
  return Array.isArray(data) ? data : [];
}

export async function fetchDiseaseRegister(params: {
  category?: string;
  overdue_only?: boolean;
  adherence?: string;
} = {}): Promise<DiseaseRegisterResponse | null> {
  const search = new URLSearchParams();
  if (params.category) search.set("category", params.category);
  if (params.overdue_only) search.set("overdue_only", "1");
  if (params.adherence) search.set("adherence", params.adherence);
  const qs = search.toString();
  return fetchAuthJson<DiseaseRegisterResponse>(`/consultations/disease-register/${qs ? `?${qs}` : ""}`);
}

export async function fetchChronicMonitoring(patientId: string): Promise<ChronicMonitoringResponse | null> {
  return fetchAuthJson<ChronicMonitoringResponse>(
    `/consultations/chronic-monitoring/${encodeURIComponent(patientId)}/`,
  );
}
