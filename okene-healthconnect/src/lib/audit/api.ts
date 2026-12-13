import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type AuditLogItem = {
  id: string;
  sequence_no: number;
  actor_user: string | null;
  actor_name: string;
  actor_role: string;
  facility: string | null;
  facility_name: string;
  action: string;
  entity_type: string;
  entity_id: string;
  details: Record<string, unknown>;
  ip_address: string | null;
  prev_hash: string;
  record_hash: string;
  created_at: string;
};

export type AuditChainVerifyResult = {
  valid: boolean;
  checked_records: number;
  head_hash?: string;
  broken_at_sequence?: number;
};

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

export async function fetchAuditLogs(params: {
  q?: string;
  action?: string;
  role?: string;
} = {}): Promise<AuditLogItem[]> {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set("q", params.q.trim());
  if (params.action?.trim()) sp.set("action", params.action.trim());
  if (params.role?.trim()) sp.set("role", params.role.trim());
  const qs = sp.toString();

  const data = await fetchAuthJson<AuditLogItem[] | { results?: AuditLogItem[] }>(
    `/audit/logs/${qs ? `?${qs}` : ""}`,
  );
  if (Array.isArray(data)) return data;
  if (data && Array.isArray(data.results)) return data.results;
  return [];
}

export async function fetchAuditChainVerify(): Promise<AuditChainVerifyResult | null> {
  return fetchAuthJson<AuditChainVerifyResult>("/audit/verify/");
}
