"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SPRING_GENTLE } from "@/components/motion/motion-config";
import {
  Bell,
  BellRing,
  CheckCheck,
  MessageSquare,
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

function urlBase64ToUint8Array(base64String: string): ArrayBuffer {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray.buffer;
}

function playTone(freq1: number, freq2: number, durationSec = 0.16) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec * 2);
    gain.connect(ctx.destination);

    const osc1 = ctx.createOscillator();
    osc1.type = "sine";
    osc1.frequency.setValueAtTime(freq1, now);
    osc1.connect(gain);
    osc1.start(now);
    osc1.stop(now + durationSec);

    const osc2 = ctx.createOscillator();
    osc2.type = "sine";
    osc2.frequency.setValueAtTime(freq2, now + durationSec);
    osc2.connect(gain);
    osc2.start(now + durationSec);
    osc2.stop(now + durationSec * 2);

    setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Autoplay policy may block audio until first user gesture
  }
}

async function showBrowserNotification(
  title: string,
  options: NotificationOptions & { actions?: { action: string; title: string }[] },
) {
  if (typeof window === "undefined" || !("Notification" in window) || Notification.permission !== "granted") {
    return;
  }
  try {
    if ("serviceWorker" in navigator) {
      const reg = await navigator.serviceWorker.ready;
      await reg.showNotification(title, options);
      return;
    }
    new Notification(title, options);
  } catch {
    // Ignore if blocked by OS/browser
  }
}

export function GlobalCallAndNotificationBar({ currentUserId }: { currentUserId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();
  const [open, setOpen] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [items, setItems] = useState<InboxItem[]>([]);
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [incomingCall, setIncomingCall] = useState<TelehealthCallItem | null>(null);
  const [acceptedCall, setAcceptedCall] = useState<TelehealthCallItem | null>(null);
  const [messagePopup, setMessagePopup] = useState<InboxItem | null>(null);
  const [notifPerm, setNotifPerm] = useState<NotificationPermission | "unsupported">("granted");

  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const initializedInboxRef = useRef(false);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const notifiedCallIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const timer = window.setTimeout(() => {
      if (typeof window === "undefined" || !("Notification" in window)) {
        setNotifPerm("unsupported");
      } else {
        setNotifPerm(Notification.permission);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  const syncWebPushSubscription = useCallback(async () => {
    if (
      typeof window === "undefined" ||
      !("Notification" in window) ||
      Notification.permission !== "granted" ||
      !("serviceWorker" in navigator) ||
      !("PushManager" in window)
    ) {
      return;
    }
    try {
      const keyRes = await fetch("/api/notifications/push-vapid-key", { cache: "no-store" });
      if (!keyRes.ok) return;
      const { public_key } = (await keyRes.json()) as { public_key?: string };
      if (!public_key) return;

      const reg = await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) {
        sub = await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(public_key),
        });
      }
      await fetch("/api/notifications/push-subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });
    } catch {
      // Ignore if push service unavailable
    }
  }, []);

  useEffect(() => {
    if (notifPerm === "granted") {
      void syncWebPushSubscription();
    }
  }, [notifPerm, syncWebPushSubscription]);

  async function requestBrowserAlerts() {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const result = await Notification.requestPermission();
    setNotifPerm(result);
    if (result === "granted") {
      void syncWebPushSubscription();
    }
  }

  const loadInbox = useCallback(async () => {
    try {
      const res = await fetch("/api/notifications/inbox", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { unread_count: number; results: InboxItem[] };
      const results = data.results ?? [];
      setUnreadCount(data.unread_count ?? 0);
      setItems(results);

      if (!initializedInboxRef.current) {
        results.forEach((it) => seenNotifIdsRef.current.add(it.id));
        initializedInboxRef.current = true;
        return;
      }

      const freshUnreadMessages = results.filter(
        (it) =>
          !seenNotifIdsRef.current.has(it.id) &&
          it.delivery_status !== "read" &&
          it.notification_type === "new_message",
      );
      results.forEach((it) => seenNotifIdsRef.current.add(it.id));

      if (freshUnreadMessages.length > 0) {
        const latest = freshUnreadMessages[0];
        playTone(660, 880, 0.12);
        setMessagePopup(latest);
        if (document.hidden || !pathname.startsWith("/telehealth")) {
          void showBrowserNotification(latest.subject || "New Telehealth Message", {
            body: latest.message,
            icon: "/images/icon-192.png",
            tag: `msg-${latest.id}`,
            data: { url: latest.action_url || "/telehealth", type: "new_message" },
          });
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, [pathname]);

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

      if (first && !notifiedCallIdsRef.current.has(first.id)) {
        notifiedCallIdsRef.current.add(first.id);
        const callKind = first.call_type === "video" ? "Video Call" : "Voice Call";
        void showBrowserNotification(`Incoming ${callKind} — ${first.caller_name}`, {
          body: `${first.facility_name || "Okene HealthConnect"} · Tap to answer`,
          icon: "/images/icon-192.png",
          tag: `call-${first.id}`,
          requireInteraction: true,
          actions: [
            { action: "answer", title: "Answer" },
            { action: "decline", title: "Decline" },
          ],
          data: {
            url: `/telehealth?session=${first.visit}`,
            type: "incoming_call",
            callId: first.id,
            visitId: first.visit,
          },
        });
      }
    } catch {
      // Ignore
    }
  }, [acceptedCall]);

  useEffect(() => {
    const initTimer = window.setTimeout(() => {
      void loadInbox();
      void pollIncomingCalls();
    }, 0);
    const inboxTimer = setInterval(() => void loadInbox(), 5_000);
    const callTimer = setInterval(() => void pollIncomingCalls(), 3_000);
    return () => {
      window.clearTimeout(initTimer);
      clearInterval(inboxTimer);
      clearInterval(callTimer);
    };
  }, [loadInbox, pollIncomingCalls]);

  // Repeating ringtone while an incoming call is ringing
  useEffect(() => {
    if (!incomingCall || acceptedCall) return;
    playTone(523.25, 659.25, 0.22);
    const ringTimer = setInterval(() => {
      playTone(523.25, 659.25, 0.22);
    }, 2_200);
    return () => clearInterval(ringTimer);
  }, [incomingCall, acceptedCall]);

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
    setMessagePopup(null);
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

  const showGlobalBanner = Boolean(incomingCall && !acceptedCall && !pathname.startsWith("/telehealth"));

  return (
    <>
      {notifPerm === "default" && (
        <button
          type="button"
          onClick={() => void requestBrowserAlerts()}
          title="Enable background call & message pop-ups"
          className="hidden h-9 cursor-pointer items-center gap-1.5 rounded-full border border-berry/30 bg-blush/70 px-3 text-[11px] font-bold text-berry transition-colors hover:bg-blush sm:inline-flex"
        >
          <BellRing className="size-3.5" aria-hidden="true" />
          <span>Enable Alerts</span>
        </button>
      )}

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

        <AnimatePresence>
          {open && (
            <motion.div
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97 }}
              transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
              className="glass-panel-strong fixed inset-x-3 top-16 z-50 max-h-[80vh] overflow-y-auto rounded-3xl p-4 sm:absolute sm:inset-x-auto sm:right-0 sm:top-11 sm:w-96"
            >
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <p className="text-sm font-bold text-ink">Notifications</p>
                <p className="text-[11px] text-muted">{unreadCount} unread</p>
              </div>
              <div className="flex items-center gap-1.5">
                {notifPerm === "default" && (
                  <button
                    type="button"
                    onClick={() => void requestBrowserAlerts()}
                    className="inline-flex h-7 items-center gap-1 rounded-full bg-blush px-2.5 text-[11px] font-bold text-berry sm:hidden"
                  >
                    <BellRing className="size-3" /> Enable Alerts
                  </button>
                )}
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
          </motion.div>
        )}
        </AnimatePresence>
      </div>

      {/* WhatsApp-style Floating New Message Pop-up */}
      <AnimatePresence>
      {messagePopup && !showGlobalBanner && (
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
          transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
          role="status"
          className="glass-panel-strong fixed right-4 bottom-20 z-40 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border-berry/35 p-4 md:bottom-6"
        >
          <div className="flex items-start gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-blush text-berry">
              <MessageSquare className="size-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-extrabold text-ink">{messagePopup.subject}</p>
              <p className="mt-0.5 line-clamp-2 text-xs text-muted">{messagePopup.message}</p>
              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void markReadAndOpen(messagePopup)}
                  className="inline-flex h-8 cursor-pointer items-center rounded-full bg-berry px-3.5 text-[11px] font-bold text-white hover:opacity-90"
                >
                  Open &amp; Reply
                </button>
                <button
                  type="button"
                  onClick={() => setMessagePopup(null)}
                  className="inline-flex h-8 cursor-pointer items-center rounded-full border border-line bg-warm px-3 text-[11px] font-semibold text-muted hover:text-ink"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* WhatsApp-style Incoming Call Pop-up */}
      <AnimatePresence>
      {showGlobalBanner && incomingCall && (
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 12, scale: 0.96 }}
          transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
          role="dialog"
          aria-label="Incoming telehealth call"
          className="glass-panel-strong fixed right-4 bottom-20 z-50 w-[min(22rem,calc(100vw-2rem))] rounded-3xl border-2 border-berry p-4 shadow-2xl md:bottom-6"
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
        </motion.div>
      )}
      </AnimatePresence>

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
