import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type {
  FeedbackReportResponse,
  HealthEducationArticleItem,
  HouseholdsResponse,
  HouseholdVisitsResponse,
  NotificationItem,
  OutreachesResponse,
} from "@/lib/community_notifications/types";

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

export async function fetchHouseholds(): Promise<HouseholdsResponse | null> {
  return fetchAuthJson<HouseholdsResponse>("/community/households/");
}

export async function fetchOutreaches(): Promise<OutreachesResponse | null> {
  return fetchAuthJson<OutreachesResponse>("/community/outreaches/");
}

export async function fetchHouseholdVisits(): Promise<HouseholdVisitsResponse | null> {
  return fetchAuthJson<HouseholdVisitsResponse>("/community/visits/");
}

export async function fetchEducationArticles(): Promise<HealthEducationArticleItem[]> {
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/notifications/education/`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: HealthEducationArticleItem[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}

export async function fetchNotificationInbox(): Promise<{
  unread_count: number;
  results: NotificationItem[];
} | null> {
  return fetchAuthJson<{ unread_count: number; results: NotificationItem[] }>("/notifications/inbox/");
}

export async function fetchFeedbackReport(): Promise<FeedbackReportResponse | null> {
  return fetchAuthJson<FeedbackReportResponse>("/notifications/feedback/");
}
