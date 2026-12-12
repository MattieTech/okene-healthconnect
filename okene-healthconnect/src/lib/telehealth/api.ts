import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type { TelehealthSessionItem, TelehealthThreadPayload } from "@/lib/telehealth/types";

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

export async function fetchTelehealthSessions(): Promise<TelehealthSessionItem[]> {
  const data = await fetchAuthJson<{ results?: TelehealthSessionItem[] }>("/consultations/telehealth/");
  return Array.isArray(data?.results) ? data.results : [];
}

export async function fetchTelehealthThread(visitId: string): Promise<TelehealthThreadPayload | null> {
  return fetchAuthJson<TelehealthThreadPayload>(
    `/consultations/telehealth/${encodeURIComponent(visitId)}/messages/`,
  );
}
