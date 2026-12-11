"use client";

import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  Smartphone,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import {
  registerOfflineDeviceAction,
  revokeOfflineDeviceAction,
  syncOfflineBatchAction,
} from "@/lib/offline/actions";
import type { OfflineDeviceItem } from "@/lib/offline/api";
import {
  deleteOfflineRecord,
  getOrCreateLocalDeviceId,
  loadDecryptedOfflineRecords,
  saveEncryptedOfflineRecord,
  updateOfflineRecordStatus,
  type DecryptedOfflineRecord,
} from "@/lib/offline/crypto-idb";

type OfflineSyncWorkspaceProps = {
  userId: string;
  initialDevices: OfflineDeviceItem[];
};

function subscribeOnline(cb: () => void) {
  window.addEventListener("online", cb);
  window.addEventListener("offline", cb);
  return () => {
    window.removeEventListener("online", cb);
    window.removeEventListener("offline", cb);
  };
}

export function OfflineSyncWorkspace({ userId, initialDevices }: OfflineSyncWorkspaceProps) {
  const isOnline = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  const [swActive, setSwActive] = useState(false);
  const [deviceId, setDeviceId] = useState("");
  const [deviceLabel, setDeviceLabel] = useState("Okene CHW Field Tablet");
  const [passphrase, setPassphrase] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [records, setRecords] = useState<DecryptedOfflineRecord[]>([]);
  const [lockedCount, setLockedCount] = useState(0);
  const [statusMsg, setStatusMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Capture form fields
  const [recordType, setRecordType] = useState<DecryptedOfflineRecord["record_type"]>("household_visit");
  const [subject, setSubject] = useState("");
  const [ward, setWard] = useState("Bariki");
  const [vitalsOrFindings, setVitalsOrFindings] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.getRegistration().then((reg) => setSwActive(Boolean(reg)));
    }
    getOrCreateLocalDeviceId().then(setDeviceId);
  }, []);

  const reloadVault = useCallback(
    async (keyPass: string) => {
      const res = await loadDecryptedOfflineRecords(keyPass, userId);
      setRecords(res.records);
      setLockedCount(res.lockedCount);
    },
    [userId],
  );

  async function handleUnlockVault(e: React.FormEvent) {
    e.preventDefault();
    if (passphrase.trim().length < 6) {
      setStatusMsg({ kind: "err", text: "Enter an offline vault passphrase of at least 6 characters." });
      return;
    }
    await reloadVault(passphrase.trim());
    setUnlocked(true);
    setStatusMsg({ kind: "ok", text: "AES-GCM 256-bit IndexedDB vault unlocked in memory." });
  }

  async function handleSaveOfflineCapture(e: React.FormEvent) {
    e.preventDefault();
    if (!unlocked) return;
    const entry: DecryptedOfflineRecord = {
      client_record_id: `okn-rec-${crypto.randomUUID()}`,
      record_type: recordType,
      client_captured_at: new Date().toISOString(),
      status: "queued",
      payload: {
        patient_or_household: subject.trim(),
        ward: ward.trim(),
        vitals_or_findings: vitalsOrFindings.trim(),
        notes: notes.trim(),
      },
    };
    await saveEncryptedOfflineRecord(entry, passphrase.trim(), userId);
    setSubject("");
    setVitalsOrFindings("");
    setNotes("");
    await reloadVault(passphrase.trim());
    setStatusMsg({ kind: "ok", text: "Encrypted record saved locally to IndexedDB queue." });
  }

  async function handleRegisterDevice() {
    if (!deviceId) return;
    setBusy(true);
    const res = await registerOfflineDeviceAction(deviceId, deviceLabel);
    setBusy(false);
    setStatusMsg({ kind: res.ok ? "ok" : "err", text: res.message });
  }

  async function handleSyncQueue(overrideResolution?: { clientRecordId: string; resolution: "keep_local_overwrite" }) {
    if (!unlocked || !deviceId) return;
    const targets = overrideResolution
      ? records.filter((r) => r.client_record_id === overrideResolution.clientRecordId)
      : records.filter((r) => r.status === "queued" || r.status === "conflict");

    if (targets.length === 0) {
      setStatusMsg({ kind: "ok", text: "No pending offline records to synchronise." });
      return;
    }

    setBusy(true);
    const res = await syncOfflineBatchAction(
      deviceId,
      targets.map((r) => ({
        client_record_id: r.client_record_id,
        record_type: r.record_type,
        client_captured_at: r.client_captured_at,
        conflict_resolution:
          overrideResolution?.clientRecordId === r.client_record_id
            ? overrideResolution.resolution
            : undefined,
        payload: r.payload,
      })),
    );
    setBusy(false);

    if (res.syncedIds) {
      for (const id of res.syncedIds) {
        await updateOfflineRecordStatus(id, { status: "synced", conflict_reason: undefined });
      }
    }
    if (res.conflicts) {
      for (const c of res.conflicts) {
        await updateOfflineRecordStatus(c.client_record_id, {
          status: "conflict",
          conflict_reason: c.reason,
          server_updated_at: c.server_updated_at,
        });
      }
    }

    await reloadVault(passphrase.trim());
    setStatusMsg({ kind: res.ok ? "ok" : "err", text: res.message });
  }

  async function handleDiscardLocal(clientRecordId: string) {
    await deleteOfflineRecord(clientRecordId);
    await reloadVault(passphrase.trim());
    setStatusMsg({ kind: "ok", text: "Local conflicting record discarded; server version kept." });
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Network Connectivity</p>
          <div className="mt-2 flex items-center gap-2 text-lg font-extrabold">
            {isOnline ? (
              <>
                <Wifi className="size-5 text-emerald-600" aria-hidden="true" />
                <span className="text-emerald-700">Online</span>
              </>
            ) : (
              <>
                <WifiOff className="size-5 text-amber-600" aria-hidden="true" />
                <span className="text-amber-700">Offline Mode</span>
              </>
            )}
          </div>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">PWA Service Worker</p>
          <p className="mt-2 text-lg font-extrabold text-ink">{swActive ? "Active & Ready" : "Registering..."}</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Encrypted Local Queue</p>
          <p className="mt-2 text-lg font-extrabold text-berry">
            {unlocked ? `${records.filter((r) => r.status !== "synced").length} Pending` : "Vault Locked"}
          </p>
        </div>
      </div>

      {statusMsg && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs font-semibold ${
            statusMsg.kind === "err"
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          {statusMsg.text}
        </div>
      )}

      {!unlocked ? (
        <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Lock className="size-5 text-berry" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">Unlock Encrypted IndexedDB Vault</h2>
          </div>
          <p className="mt-1 text-xs text-muted">
            Offline clinical and CHW records are encrypted at rest with Web Crypto AES-GCM 256-bit before storage in
            IndexedDB. Enter your local vault passphrase to capture or sync records.
          </p>
          <form onSubmit={handleUnlockVault} className="mt-4 flex flex-wrap gap-3">
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Vault passphrase (min 6 chars)"
              required
              className="h-10 min-w-64 flex-1 rounded-2xl border border-line bg-soft/50 px-4 text-xs text-ink"
            />
            <button
              type="submit"
              className="inline-flex h-10 items-center gap-2 rounded-full bg-berry px-5 text-xs font-bold text-white"
            >
              <KeyRound className="size-4" aria-hidden="true" />
              <span>Unlock Local Vault</span>
            </button>
          </form>
        </section>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">Capture Offline Record (Encrypted IndexedDB)</h2>
            {lockedCount > 0 && (
              <p className="mt-1 text-xs text-amber-800">
                {lockedCount} stored record(s) were encrypted under a different passphrase and remain locked.
              </p>
            )}
            <form onSubmit={handleSaveOfflineCapture} className="mt-4 space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <select
                  value={recordType}
                  onChange={(e) => setRecordType(e.target.value as DecryptedOfflineRecord["record_type"])}
                  className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                >
                  <option value="household_visit">CHW Household Visit</option>
                  <option value="vital_signs">Outreach Vital Signs</option>
                  <option value="immunisation_note">Immunisation Field Note</option>
                </select>
                <input
                  value={ward}
                  onChange={(e) => setWard(e.target.value)}
                  required
                  placeholder="Ward"
                  className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                />
              </div>

              <input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                required
                placeholder="Patient ID / Household Code & Name"
                className="h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
              <input
                value={vitalsOrFindings}
                onChange={(e) => setVitalsOrFindings(e.target.value)}
                required
                placeholder="Vitals (e.g. BP 120/80, Temp 36.8°C) or Field Findings"
                className="h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={2}
                placeholder="Additional clinical / outreach notes..."
                className="w-full rounded-2xl border border-line bg-soft/50 p-3 text-xs text-ink"
              />

              <div className="flex justify-end">
                <button
                  type="submit"
                  className="inline-flex h-9 items-center rounded-full bg-berry px-4 text-xs font-bold text-white"
                >
                  Save Encrypted Locally
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">Sync Queue &amp; Conflict Resolution</h2>
              <button
                type="button"
                disabled={busy || !isOnline}
                onClick={() => handleSyncQueue()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white disabled:opacity-50"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>{busy ? "Syncing..." : "Sync Queued Records"}</span>
              </button>
            </div>

            {records.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No encrypted records stored on this device.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {records.map((r) => (
                  <article key={r.client_record_id} className="rounded-2xl border border-line bg-warm/60 p-3.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink">{r.payload.patient_or_household}</span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          r.status === "synced"
                            ? "bg-emerald-50 text-emerald-700"
                            : r.status === "conflict"
                              ? "bg-rose-50 text-rose-700"
                              : "bg-blush text-berry"
                        }`}
                      >
                        {r.status === "synced" && <CheckCircle2 className="size-3" aria-hidden="true" />}
                        {r.status === "conflict" && <AlertTriangle className="size-3" aria-hidden="true" />}
                        {r.status.toUpperCase()}
                      </span>
                    </div>
                    <p className="mt-1 text-muted">
                      {r.record_type} · {r.payload.ward} · {new Date(r.client_captured_at).toLocaleString()}
                    </p>
                    <p className="mt-1 text-ink">{r.payload.vitals_or_findings}</p>

                    {r.status === "conflict" && (
                      <div className="mt-2 rounded-xl border border-rose-200 bg-rose-50 p-2.5">
                        <p className="font-semibold text-rose-800">{r.conflict_reason}</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleSyncQueue({
                                clientRecordId: r.client_record_id,
                                resolution: "keep_local_overwrite",
                              })
                            }
                            className="h-7 rounded-full bg-berry px-3 text-[11px] font-bold text-white"
                          >
                            Overwrite Server with Local
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDiscardLocal(r.client_record_id)}
                            className="inline-flex h-7 items-center gap-1 rounded-full border border-line bg-white px-3 text-[11px] font-semibold text-ink"
                          >
                            <Trash2 className="size-3" aria-hidden="true" />
                            <span>Discard Local</span>
                          </button>
                        </div>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Smartphone className="size-5 text-berry" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">Registered Offline Devices &amp; Remote Revocation</h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              value={deviceLabel}
              onChange={(e) => setDeviceLabel(e.target.value)}
              placeholder="Device Label"
              className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
            />
            <button
              type="button"
              disabled={busy || !deviceId || !isOnline}
              onClick={handleRegisterDevice}
              className="h-9 rounded-full border border-line bg-white px-4 text-xs font-bold text-berry hover:bg-blush disabled:opacity-50"
            >
              Register This Browser
            </button>
          </div>
        </div>

        {initialDevices.length === 0 ? (
          <p className="mt-4 text-sm text-muted">No offline devices registered yet.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {initialDevices.map((d) => (
              <div
                key={d.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-warm/60 p-3.5 text-xs"
              >
                <div>
                  <p className="font-bold text-ink">
                    {d.device_label}{" "}
                    <span className="font-normal text-muted">({d.device_id})</span>
                  </p>
                  <p className="text-muted">
                    Owner: {d.user_name} ({d.user_role}) · Last Sync:{" "}
                    {d.last_sync_at ? new Date(d.last_sync_at).toLocaleString() : "Never"}
                  </p>
                </div>

                {d.is_revoked ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-3 py-1 text-[11px] font-bold text-rose-700">
                    <ShieldAlert className="size-3.5" aria-hidden="true" />
                    Revoked
                  </span>
                ) : (
                  <form action={revokeOfflineDeviceAction}>
                    <input type="hidden" name="device_pk" value={d.id} />
                    <button
                      type="submit"
                      className="h-8 rounded-full border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      Remote Revoke
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
