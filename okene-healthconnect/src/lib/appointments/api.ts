import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type {
  AppointmentItem,
  FacilitySummary,
  PublicQueueBoardResponse,
  QueueStats,
  ServiceCatalogueItem,
  StaffQueueBoardResponse,
} from "@/lib/appointments/types";

async function getAccessToken(): Promise<string> {
  const store = await cookies();
  return store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
}

export async function fetchFacilitiesAndServices(): Promise<{
  facilities: FacilitySummary[];
  services: ServiceCatalogueItem[];
}> {
  const base = getBackendApiBaseUrl();
  try {
    const [facRes, srvRes] = await Promise.all([
      fetch(`${base}/facilities/?only_phc=true`, { headers: { Accept: "application/json" }, cache: "no-store" }),
      fetch(`${base}/facilities/services/`, { headers: { Accept: "application/json" }, cache: "no-store" }),
    ]);
    const facilities = facRes.ok ? ((await facRes.json()) as FacilitySummary[]) : [];
    const services = srvRes.ok ? ((await srvRes.json()) as ServiceCatalogueItem[]) : [];
    return {
      facilities: Array.isArray(facilities) ? facilities : [],
      services: Array.isArray(services) ? services : [],
    };
  } catch {
    return { facilities: [], services: [] };
  }
}

export async function fetchAppointmentsList(params: {
  date?: string;
  status?: string;
  service?: string;
  q?: string;
  all_dates?: boolean;
} = {}): Promise<{
  date?: string;
  facility?: { id: string; name: string; ward: string } | null;
  stats?: QueueStats | null;
  count: number;
  results: AppointmentItem[];
  error?: string;
}> {
  const token = await getAccessToken();
  if (!token) return { count: 0, results: [], error: "Not authenticated." };

  const search = new URLSearchParams();
  if (params.date?.trim()) search.set("date", params.date.trim());
  if (params.status?.trim()) search.set("status", params.status.trim());
  if (params.service?.trim()) search.set("service", params.service.trim());
  if (params.q?.trim()) search.set("q", params.q.trim());
  if (params.all_dates) search.set("all_dates", "1");

  const qs = search.toString();
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/appointments/${qs ? `?${qs}` : ""}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) {
      return { count: 0, results: [], error: "Unable to load appointments." };
    }
    return (await res.json()) as {
      date?: string;
      facility?: { id: string; name: string; ward: string } | null;
      stats?: QueueStats | null;
      count: number;
      results: AppointmentItem[];
    };
  } catch {
    return { count: 0, results: [], error: "Backend API server is unreachable." };
  }
}

export async function fetchStaffQueueBoard(dateStr?: string): Promise<StaffQueueBoardResponse | null> {
  const token = await getAccessToken();
  if (!token) return null;
  const search = new URLSearchParams();
  if (dateStr?.trim()) search.set("date", dateStr.trim());
  const qs = search.toString();
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/appointments/queue-board/${qs ? `?${qs}` : ""}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as StaffQueueBoardResponse;
  } catch {
    return null;
  }
}

export async function fetchPublicQueueBoard(facilityId?: string): Promise<PublicQueueBoardResponse | null> {
  const search = new URLSearchParams({ mode: "public_display" });
  if (facilityId?.trim()) search.set("facility", facilityId.trim());
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/appointments/queue-board/?${search.toString()}`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as PublicQueueBoardResponse;
  } catch {
    return null;
  }
}
