"use client";

import { useEffect, useRef, useState } from "react";
import { Clock } from "lucide-react";
import { signOutAction } from "@/lib/auth/actions";

const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000; // 15 minutes (HOD Section 8.2)
const WARNING_THRESHOLD_MS = 60 * 1000; // Warn 60 seconds before automatic logout

export function InactivityGuard({ timeoutMs = DEFAULT_TIMEOUT_MS }: { timeoutMs?: number }) {
  const [warningSeconds, setWarningSeconds] = useState<number | null>(null);
  const lastActivityRef = useRef<number>(0);

  useEffect(() => {
    lastActivityRef.current = Date.now();

    const markActive = () => {
      lastActivityRef.current = Date.now();
      setWarningSeconds((prev) => (prev !== null ? null : prev));
    };

    const events = ["mousedown", "keydown", "touchstart", "scroll"] as const;
    for (const evt of events) {
      window.addEventListener(evt, markActive, { passive: true });
    }

    const interval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current;
      const remaining = timeoutMs - elapsed;

      if (remaining <= 0) {
        window.clearInterval(interval);
        void signOutAction();
      } else if (remaining <= WARNING_THRESHOLD_MS) {
        setWarningSeconds(Math.ceil(remaining / 1000));
      }
    }, 1000);

    const sendHeartbeat = (offline = false) => {
      if (offline && typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon(
          "/api/auth/presence",
          new Blob([JSON.stringify({ offline: true })], { type: "application/json" }),
        );
        return;
      }
      if (document.visibilityState === "visible") {
        void fetch("/api/auth/presence", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ offline: false }),
          keepalive: true,
        }).catch(() => undefined);
      }
    };

    sendHeartbeat(false);
    const heartbeatInterval = window.setInterval(() => sendHeartbeat(false), 25_000);
    const handlePageHide = () => sendHeartbeat(true);
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, markActive);
      }
      window.clearInterval(interval);
      window.clearInterval(heartbeatInterval);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [timeoutMs]);

  if (warningSeconds === null) return null;

  return (
    <div
      role="alertdialog"
      aria-labelledby="inactivity-title"
      className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-md rounded-2xl border border-accent/40 bg-white p-5 shadow-lift sm:right-6 sm:left-auto"
    >
      <div className="flex items-start gap-3.5">
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-berry">
          <Clock className="size-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="inactivity-title" className="text-sm font-bold text-ink">
            Session inactivity protection
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            To protect confidential healthcare records, your session will sign out automatically in{" "}
            <strong className="font-bold text-berry">{warningSeconds}s</strong>. Move your cursor or press Stay Signed In
            to continue working.
          </p>
          <button
            type="button"
            onClick={() => {
              lastActivityRef.current = Date.now();
              setWarningSeconds(null);
            }}
            className="mt-3 inline-flex h-9 cursor-pointer items-center rounded-full bg-berry px-4 text-xs font-semibold text-white transition-colors hover:bg-berry-dark"
          >
            Stay Signed In
          </button>
        </div>
      </div>
    </div>
  );
}
