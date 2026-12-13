"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Bell,
  CheckCheck,
  Languages,
  Phone,
  PhoneIncoming,
  PhoneOff,
  RefreshCw,
  Settings2,
  Video,
  X,
} from "lucide-react";
import { WebRtcCallOverlay } from "@/components/telehealth/webrtc-call-overlay";
import type { TelehealthCallItem } from "@/lib/telehealth/types";

type InboxItem = {
  id: string;
  subject: string;
  message: string;
  channel: string;
  channel_label: string;
  notification_type: string;
  action_url?: string;
  delivery_status: string;
  status_label: string;
  retry_count?: number;
  last_error?: string;
  created_at: string;
};

type Prefs = {
  in_app_enabled: boolean;
  email_enabled: boolean;
  sms_enabled: boolean;
  preferred_language: "en" | "ebira";
};

export function GlobalCallAndNotificationBar({ currentUserId }: { currentUserId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [incomingCall, setIncomingCall] = useState<TelehealthCallItem | null>(null);
  const [acceptedCall, setAcceptedCall] = useState<TelehealthCallItem | null>(null);
  const [lang, setLang] = useState<"en" | "ebira">("en");
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("okene_lang");
      if (saved === "en" || saved === "ebira") setLang(saved);
    } catch {
      // Ignore storage errors
    }
    const onLangChanged = (e: Event) => {
      const next = (e as CustomEvent<"en" | "ebira">).detail;
      if (next === "en" || next === "ebira") setLang(next);
    };
    window.addEventListener("ohc:lang-changed", onLangChanged);
    return () => window.removeEventListener("ohc:lang-changed", onLangChanged);
  }, []);

  async function toggleLanguage() {
    const next: "en" | "ebira" = lang === "en" ? "ebira" : "en";
    setLang(next);
    window.dispatchEvent(new CustomEvent("ohc:lang-changed", { detail: next }));
    try {
      localStorage.setItem("okene_lang", next);
    } catch {
      // Ignore
    }
    await fetch("/api/notifications/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferred_language: next }),
    }).catch(() => {});
  }

  const loadInbox = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/inbox", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { unread_count: number; results: InboxItem[] };
      setUnreadCount(data.unread_count ?? 0);
      setItems(data.results ?? []);
    } catch {
      // Ignore transient network errors
    }
  }, []);

  const loadPrefs = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/preferences", { cache: "no-store" });
      if (!res.ok) return;
      setPrefs((await res.json()) as Prefs);
    } catch {
      // Ignore
    }
  }, []);

  const pollIncomingCalls = useCallback(async () => {
    if (acceptedCall) return;
    try {
      const res = await fetch("/api/telehealth/incoming-calls", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { results?: TelehealthCallItem[] };
      const first = data.results?.[0] ?? null;
      setIncomingCall(first);
    } catch {
      // Ignore
    }
  }, [acceptedCall]);

  useEffect(() => {
    void loadInbox();
    void pollIncomingCalls();
    const inboxTimer = setInterval(() => void loadInbox(), 15_000);
    const callTimer = setInterval(() => void pollIncomingCalls(), 3_000);
    return () => {
      clearInterval(inboxTimer);
      clearInterval(callTimer);
    };
  }, [loadInbox, pollIncomingCalls]);

  useEffect(() => {
    if (!open) return;
    function onDocClick(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, [open]);

  async function markReadAndOpen(item: InboxItem) {
    if (item.delivery_status !== "read") {
      await fetch(`/api/notifications/inbox/${item.id}/read`, { method: "POST" }).catch(() => {});
      void loadInbox();
    }
    setOpen(false);
    if (item.action_url) {
      router.push(item.action_url);
    }
  }

  async function markAllRead() {
    await fetch("/api/notifications/inbox/mark-all-read", { method: "POST" }).catch(() => {});
    void loadInbox();
  }

  async function retryItem(id: string) {
    await fetch(`/api/notifications/inbox/${id}/retry`, { method: "POST" }).catch(() => {});
    void loadInbox();
  }

  async function updatePref(patch: Partial<Prefs>) {
    const res = await fetch("/api/notifications/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(patch),
    }).catch(() => null);
    if (res && res.ok) {
      setPrefs((await res.json()) as Prefs);
    }
  }

  async function declineIncoming(call: TelehealthCallItem) {
    await fetch(`/api/telehealth/${call.visit}/calls/${call.id}/signal`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reject" }),
    }).catch(() => {});
    setIncomingCall(null);
  }

  function acceptIncoming(call: TelehealthCallItem) {
    setIncomingCall(null);
    setAcceptedCall(call);
  }

  // Avoid duplicate overlay when already on /telehealth with active session handling it,
  // unless the user accepted from the global listener
  const showGlobalBanner = Boolean(incomingCall && !acceptedCall && !pathname.startsWith("/telehealth"));

  return (
    <>
      <button
        type="button"
        onClick={() => void toggleLanguage()}
        title="Switch language (English / Ebira)"
        aria-label={`Current language: ${lang === "ebira" ? "Ebira" : "English"}. Click to switch.`}
        className="hidden h-9 cursor-pointer items-center gap-1 rounded-full border border-line bg-warm px-2.5 text-[11px] font-bold text-ink transition-colors hover:border-berry/40 hover:bg-blush hover:text-berry lg:inline-flex"
      >
        <Languages className="size-3.5" aria-hidden="true" />
        <span>{lang === "ebira" ? "EBIRA" : "EN"}</span>
      </button>

      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          onClick={() => {
            const next = !open;
            setOpen(next);
            if (next) {
              void loadInbox();
              if (!prefs) void loadPrefs();
            }
          }}
          aria-label={`Notifications (${unreadCount} unread)`}
          className="relative inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-line bg-warm text-ink transition-colors hover:border-berry/40 hover:bg-blush hover:text-berry"
        >
          <Bell className="size-4" aria-hidden="true" />
          {unreadCount > 0 && (
            <span className="absolute -top-1 -right-1 inline-flex min-w-4.5 items-center justify-center rounded-full bg-berry px-1 text-[10px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="fixed inset-x-3 top-16 z-50 max-h-[80vh] overflow-y-auto rounded-3xl border border-line bg-white p-4 shadow-xl sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <p className="text-sm font-bold text-ink">Notifications</p>
                <p className="text-[11px] text-muted">{unreadCount} unread</p>
              </div>
              <div className="flex items-center gap-1.5">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => void markAllRead()}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-soft px-2.5 text-[11px] font-semibold text-berry hover:bg-blush"
                  >
                    <CheckCheck className="size-3" /> Mark all read
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setShowPrefs((p) => !p)}
                  aria-label="Notification preferences"
                  className="inline-flex size-7 items-center justify-center rounded-full border border-line text-muted hover:text-ink"
                >
                  <Settings2 className="size-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close notifications"
                  className="inline-flex size-7 items-center justify-center rounded-full border border-line text-muted hover:text-ink"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            </div>

            {showPrefs && prefs && (
              <div className="mt-3 space-y-2 rounded-2xl border border-line bg-warm p-3 text-xs">
                <p className="font-bold text-ink">Channel Preferences</p>
                <label className="flex items-center justify-between gap-2">
                  <span>In-App Notifications</span>
                  <input
                    type="checkbox"
                    checked={prefs.in_app_enabled}
                    onChange={(e) => void updatePref({ in_app_enabled: e.target.checked })}
                    className="accent-berry"
                  />
                </label>
                <label className="flex items-center justify-between gap-2">
                  <span>Email Notifications</span>
                  <input
                    type="checkbox"
                    checked={prefs.email_enabled}
                    onChange={(e) => void updatePref({ email_enabled: e.target.checked })}
                    className="accent-berry"
                  />
                </label>
                <label className="flex items-center justify-between gap-2">
                  <span>SMS Reminders</span>
                  <input
                    type="checkbox"
                    checked={prefs.sms_enabled}
                    onChange={(e) => void updatePref({ sms_enabled: e.target.checked })}
                    className="accent-berry"
                  />
                </label>
              </div>
            )}

            <div className="mt-3 space-y-2">
              {items.length === 0 ? (
                <p className="rounded-2xl bg-warm p-4 text-center text-xs text-muted">
                  No notifications yet.
                </p>
              ) : (
                items.slice(0, 15).map((item) => {
                  const isUnread = item.delivery_status !== "read";
                  const canRetry =
                    item.channel !== "in_app" &&
                    ["failed", "not_configured", "queued"].includes(item.delivery_status);
                  return (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-3 text-xs transition-colors ${
                        isUnread ? "border-berry/30 bg-blush/35" : "border-line bg-warm/60"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void markReadAndOpen(item)}
                        className="w-full text-left"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-ink">{item.subject || item.notification_type}</span>
                          <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-muted">
                            {item.channel_label}
                          </span>
                        </div>
                        <p className="mt-1 text-muted">{item.message}</p>
                        <div className="mt-1.5 flex items-center justify-between text-[10px] text-muted">
                          <span>{new Date(item.created_at).toLocaleString()}</span>
                          <span
                            className={
                              item.delivery_status === "failed" || item.delivery_status === "not_configured"
                                ? "font-semibold text-rose-700"
                                : "text-muted"
                            }
                          >
                            {item.status_label}
                          </span>
                        </div>
                      </button>
                      {canRetry && (
                        <div className="mt-2 flex items-center justify-between gap-2 border-t border-line/60 pt-2">
                          <span className="truncate text-[10px] text-rose-700">{item.last_error}</span>
                          <button
                            type="button"
                            onClick={() => void retryItem(item.id)}
                            className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-berry hover:bg-soft"
                          >
                            <RefreshCw className="size-3" /> Retry
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {showGlobalBanner && incomingCall && (
        <div
          role="dialog"
          aria-label="Incoming telehealth call"
          className="fixed right-4 bottom-20 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border-2 border-berry bg-white p-4 shadow-2xl md:bottom-6"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex size-11 shrink-0 animate-pulse items-center justify-center rounded-2xl bg-berry text-white">
              {incomingCall.call_type === "video" ? (
                <Video className="size-5" aria-hidden="true" />
              ) : (
                <PhoneIncoming className="size-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold tracking-wide text-berry uppercase">
                Incoming {incomingCall.call_type === "video" ? "Video" : "Voice"} Call
              </p>
              <p className="truncate text-sm font-extrabold text-ink">{incomingCall.caller_name}</p>
              <p className="truncate text-xs text-muted">
                {incomingCall.caller_role?.replace(/_/g, " ") || "Okene HealthConnect"} ·{" "}
                {incomingCall.facility_name || "PHC"}
              </p>
            </div>
          </div>

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void declineIncoming(incomingCall)}
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <PhoneOff className="size-4" /> Decline
            </button>
            <button
              type="button"
              onClick={() => acceptIncoming(incomingCall)}
              className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-emerald-600 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <Phone className="size-4" /> Accept
            </button>
          </div>
        </div>
      )}

      {acceptedCall && (
        <WebRtcCallOverlay
          key={acceptedCall.id}
          visitId={acceptedCall.visit}
          currentUserId={currentUserId}
          peerName={acceptedCall.caller_name}
          outgoingRequest={null}
          incomingCall={acceptedCall}
          onClose={() => setAcceptedCall(null)}
        />
      )}
    </>
  );
}
