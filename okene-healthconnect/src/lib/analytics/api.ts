import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type {
  FollowUpTasksResponse,
  MlReadinessResponse,
  OperationalReportResponse,
  PreventiveAlertsResponse,
  RecommendationRuleItem,
} from "@/lib/analytics/types";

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

export async function fetchRecommendationRules(): Promise<RecommendationRuleItem[]> {
  const data = await fetchAuthJson<{ results?: RecommendationRuleItem[] }>("/recommendations/rules/");
  return Array.isArray(data?.results) ? data.results : [];
}

export async function fetchPreventiveAlerts(): Promise<PreventiveAlertsResponse | null> {
  return fetchAuthJson<PreventiveAlertsResponse>("/recommendations/alerts/");
}

export async function fetchMlReadiness(): Promise<MlReadinessResponse | null> {
  return fetchAuthJson<MlReadinessResponse>("/recommendations/ml-readiness/");
}

export async function fetchOperationalReport(
  period: "daily" | "weekly" | "monthly" | "quarterly" = "monthly",
): Promise<OperationalReportResponse | null> {
  return fetchAuthJson<OperationalReportResponse>(`/analytics/operational-report/?period=${period}`);
}

export async function fetchFollowUpTasks(): Promise<FollowUpTasksResponse | null> {
  return fetchAuthJson<FollowUpTasksResponse>("/recommendations/followups/");
}
