import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type OfflineDeviceItem = {
  id: string;
  device_id: string;
  device_label: string;
  user_name: string;
  user_role: string;
  is_revoked: boolean;
  revoked_at: string | null;
  last_sync_at: string | null;
  created_at: string;
};

export async function fetchOfflineDevices(): Promise<OfflineDeviceItem[]> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return [];
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/offline-devices/`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { results?: OfflineDeviceItem[] };
    return Array.isArray(data.results) ? data.results : [];
  } catch {
    return [];
  }
}
