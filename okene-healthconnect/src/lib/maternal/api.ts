import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type { ANCEpisodesResponse, FamilyPlanningItem, PostnatalVisitItem } from "@/lib/maternal/types";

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

export async function fetchAncEpisodes(params: { status?: string; risk_level?: string } = {}): Promise<ANCEpisodesResponse | null> {
  const search = new URLSearchParams();
  if (params.status) search.set("status", params.status);
  if (params.risk_level) search.set("risk_level", params.risk_level);
  const qs = search.toString();
  return fetchAuthJson<ANCEpisodesResponse>(`/maternal/episodes/${qs ? `?${qs}` : ""}`);
}

export async function fetchPostnatalVisits(): Promise<PostnatalVisitItem[]> {
  const data = await fetchAuthJson<{ results: PostnatalVisitItem[] }>("/maternal/postnatal/");
  return data?.results ?? [];
}

export async function fetchFamilyPlanningRecords(): Promise<{
  allowed: boolean;
  results: FamilyPlanningItem[];
}> {
  const data = await fetchAuthJson<{ results: FamilyPlanningItem[] }>("/maternal/family-planning/");
  if (!data) return { allowed: false, results: [] };
  return { allowed: true, results: data.results ?? [] };
}
