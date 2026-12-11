"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type OfflineSyncServerResult = {
  ok: boolean;
  reauthRequired?: boolean;
  revoked?: boolean;
  message: string;
  syncedIds?: string[];
  conflicts?: Array<{
    client_record_id: string;
    reason: string;
    server_updated_at: string;
  }>;
};

export async function registerOfflineDeviceAction(
  deviceId: string,
  deviceLabel: string,
): Promise<{ ok: boolean; message: string }> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { ok: false, message: "Session expired — please sign in again." };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/offline-devices/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({ device_id: deviceId, device_label: deviceLabel }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return {
        ok: false,
        message: typeof payload?.detail === "string" ? payload.detail : "Could not register device.",
      };
    }
    revalidatePath("/offline-sync");
    return { ok: true, message: "Offline field device registered." };
  } catch {
    return { ok: false, message: "Backend server unreachable." };
  }
}

export async function revokeOfflineDeviceAction(formData: FormData): Promise<void> {
  const id = String(formData.get("device_pk") ?? "").trim();
  if (!id) return;
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return;

  await fetch(`${getBackendApiBaseUrl()}/auth/offline-devices/${encodeURIComponent(id)}/revoke/`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
      Accept: "application/json",
    },
    body: JSON.stringify({}),
    cache: "no-store",
  }).catch(() => undefined);

  revalidatePath("/offline-sync");
}

export async function syncOfflineBatchAction(
  deviceId: string,
  records: Array<{
    client_record_id: string;
    record_type: string;
    client_captured_at: string;
    conflict_resolution?: string;
    payload: Record<string, unknown>;
  }>,
): Promise<OfflineSyncServerResult> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) {
    return {
      ok: false,
      reauthRequired: true,
      message: "Re-authentication required before synchronising encrypted offline records.",
    };
  }

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/offline-sync/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({ device_id: deviceId, records }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (res.status === 401) {
      return {
        ok: false,
        reauthRequired: true,
        message: "Session expired. Please re-authenticate to complete sync.",
      };
    }
    if (res.status === 403 && payload?.code === "DEVICE_REVOKED") {
      return {
        ok: false,
        revoked: true,
        message: String(payload.detail ?? "Device remotely revoked."),
      };
    }
    if (!res.ok) {
      return {
        ok: false,
        message: typeof payload?.detail === "string" ? payload.detail : "Sync failed.",
      };
    }

    revalidatePath("/offline-sync");
    const syncedIds = Array.isArray(payload?.synced_ids) ? (payload.synced_ids as string[]) : [];
    const conflicts = Array.isArray(payload?.conflicts)
      ? (payload.conflicts as OfflineSyncServerResult["conflicts"])
      : [];

    return {
      ok: true,
      syncedIds,
      conflicts,
      message:
        conflicts && conflicts.length > 0
          ? `Synced ${syncedIds.length} record(s); ${conflicts.length} conflict(s) require resolution.`
          : `Successfully synced ${syncedIds.length} encrypted record(s).`,
    };
  } catch {
    return { ok: false, message: "Network offline or backend server unreachable." };
  }
}
