"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { AnimatedLoaderRing, AnimatedSuccessCheck } from "@/components/motion/animated-icons";
import { EASE_CALM, SPRING_GENTLE } from "@/components/motion/motion-config";

export type ToastTone = "success" | "error" | "info" | "loading";

export type ToastItem = {
  id: string;
  tone: ToastTone;
  title?: string;
  message: string;
  durationMs?: number;
};

type ToastInput = Omit<ToastItem, "id"> & { id?: string };

type ToastContextValue = {
  showToast: (input: ToastInput) => string;
  updateToast: (id: string, patch: Partial<Omit<ToastItem, "id">>) => void;
  dismissToast: (id: string) => void;
  success: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
  loading: (message: string, title?: string) => string;
};

const ToastContext = createContext<ToastContextValue | null>(null);

export const OHC_TOAST_EVENT = "ohc:toast";

export function dispatchToast(input: ToastInput) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ToastInput>(OHC_TOAST_EVENT, { detail: input }));
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: (input) => {
        dispatchToast(input);
        return input.id ?? "fallback";
      },
      updateToast: () => {},
      dismissToast: () => {},
      success: (message, title) => {
        dispatchToast({ tone: "success", message, title });
        return "fallback";
      },
      error: (message, title) => {
        dispatchToast({ tone: "error", message, title });
        return "fallback";
      },
      info: (message, title) => {
        dispatchToast({ tone: "info", message, title });
        return "fallback";
      },
      loading: (message, title) => {
        dispatchToast({ tone: "loading", message, title });
        return "fallback";
      },
    };
  }
  return ctx;
}

const TONE_STYLES: Record<
  ToastTone,
  {
    container: string;
    iconWrap: string;
    title: string;
    Icon: ComponentType<{ className?: string }>;
  }
> = {
  success: {
    container: "border-emerald-200/90 bg-white/95 text-ink",
    iconWrap: "bg-emerald-500/15 text-emerald-700",
    title: "text-emerald-900",
    Icon: AnimatedSuccessCheck,
  },
  error: {
    container: "border-rose-200/90 bg-white/95 text-ink",
    iconWrap: "bg-rose-500/15 text-rose-700",
    title: "text-rose-900",
    Icon: AlertCircle,
  },
  info: {
    container: "border-line bg-white/95 text-ink",
    iconWrap: "bg-blush text-berry",
    title: "text-berry",
    Icon: Info,
  },
  loading: {
    container: "border-line bg-white/95 text-ink",
    iconWrap: "bg-blush text-berry",
    title: "text-berry",
    Icon: AnimatedLoaderRing,
  },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const prefersReduced = useReducedMotion();
  const timersRef = useRef<Map<string, number>>(new Map());
  const seqRef = useRef(0);

  const dismissToast = useCallback((id: string) => {
    const existing = timersRef.current.get(id);
    if (existing) {
      window.clearTimeout(existing);
      timersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const scheduleAutoDismiss = useCallback(
    (id: string, tone: ToastTone, durationMs?: number) => {
      const existing = timersRef.current.get(id);
      if (existing) {
        window.clearTimeout(existing);
        timersRef.current.delete(id);
      }
      if (tone === "loading") return;
      const ms = durationMs ?? (tone === "error" ? 6500 : 4500);
      if (ms <= 0) return;
      const timer = window.setTimeout(() => {
        dismissToast(id);
      }, ms);
      timersRef.current.set(id, timer);
    },
    [dismissToast],
  );

  const showToast = useCallback(
    (input: ToastInput): string => {
      seqRef.current += 1;
      const id =
        input.id ??
        (typeof crypto !== "undefined" && crypto.randomUUID
          ? crypto.randomUUID()
          : `toast-${Date.now()}-${seqRef.current}`);
      setToasts((prev) => {
        const filtered = prev.filter((t) => t.id !== id);
        return [...filtered.slice(-3), { ...input, id }];
      });
      scheduleAutoDismiss(id, input.tone, input.durationMs);
      return id;
    },
    [scheduleAutoDismiss],
  );

  const updateToast = useCallback(
    (id: string, patch: Partial<Omit<ToastItem, "id">>) => {
      setToasts((prev) =>
        prev.map((t) => {
          if (t.id !== id) return t;
          const next = { ...t, ...patch };
          scheduleAutoDismiss(id, next.tone, next.durationMs);
          return next;
        }),
      );
    },
    [scheduleAutoDismiss],
  );

  useEffect(() => {
    const onExternalToast = (evt: Event) => {
      const detail = (evt as CustomEvent<ToastInput>).detail;
      if (detail?.message) {
        showToast(detail);
      }
    };
    window.addEventListener(OHC_TOAST_EVENT, onExternalToast);
    const timers = timersRef.current;
    return () => {
      window.removeEventListener(OHC_TOAST_EVENT, onExternalToast);
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
    };
  }, [showToast]);

  const value = useMemo<ToastContextValue>(
    () => ({
      showToast,
      updateToast,
      dismissToast,
      success: (message, title) => showToast({ tone: "success", message, title }),
      error: (message, title) => showToast({ tone: "error", message, title }),
      info: (message, title) => showToast({ tone: "info", message, title }),
      loading: (message, title) => showToast({ tone: "loading", message, title }),
    }),
    [dismissToast, showToast, updateToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}

      {/* Global viewport-pinned glass notification stack */}
      <div
        aria-live="polite"
        aria-label="Notifications"
        className="pointer-events-none fixed inset-x-3 bottom-[5rem] z-[90] flex flex-col items-center gap-2.5 sm:inset-x-auto sm:top-20 sm:right-5 sm:bottom-auto sm:w-full sm:max-w-sm sm:items-end print:hidden"
      >
        <AnimatePresence initial={false}>
          {toasts.map((toast) => {
            const cfg = TONE_STYLES[toast.tone];
            const Icon = cfg.Icon;
            return (
              <motion.div
                key={toast.id}
                layout={!prefersReduced}
                initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 14, scale: 0.96 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.96 }}
                transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
                role={toast.tone === "error" ? "alert" : "status"}
                className={`pointer-events-auto flex w-full items-start gap-3 rounded-2xl border p-3.5 shadow-lift backdrop-blur-xl ${cfg.container}`}
              >
                <span
                  className={`mt-0.5 inline-flex size-8 shrink-0 items-center justify-center rounded-xl ${cfg.iconWrap}`}
                >
                  <Icon
                    className={`size-4 ${toast.tone === "loading" ? "animate-spin" : ""}`}
                    aria-hidden="true"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  {toast.title && (
                    <p className={`text-xs font-bold ${cfg.title}`}>{toast.title}</p>
                  )}
                  <p className="text-xs leading-relaxed font-medium text-ink">{toast.message}</p>
                </div>
                <button
                  type="button"
                  onClick={() => dismissToast(toast.id)}
                  aria-label="Dismiss notification"
                  className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-soft hover:text-berry"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Drop-in bridge for React `useActionState` forms: automatically surfaces
 * server-action success and error messages in the global viewport toast stack
 * so feedback is always visible regardless of scroll position.
 */
export function ActionToastFeedback({
  state,
  successTitle = "Saved",
  errorTitle = "Action could not be completed",
}: {
  state: { status: string; message?: string };
  successTitle?: string;
  errorTitle?: string;
}) {
  const { showToast } = useToast();
  const lastFiredRef = useRef<string>("");

  useEffect(() => {
    if (state.status !== "success" && state.status !== "error") return;
    if (!state.message) return;
    const key = `${state.status}:${state.message}`;
    if (lastFiredRef.current === key) return;
    lastFiredRef.current = key;
    showToast({
      tone: state.status === "error" ? "error" : "success",
      title: state.status === "error" ? errorTitle : successTitle,
      message: state.message,
    });
  }, [state.status, state.message, showToast, successTitle, errorTitle]);

  return null;
}

/**
 * Inline subtle status pill for local context alongside the global toast.
 */
export function InlineActionFeedback({
  state,
}: {
  state: { status: string; message?: string };
}) {
  const prefersReduced = useReducedMotion();
  if ((state.status !== "success" && state.status !== "error") || !state.message) return null;

  return (
    <motion.div
      initial={prefersReduced ? false : { opacity: 0, y: -4 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, ease: EASE_CALM }}
      role={state.status === "error" ? "alert" : "status"}
      className={`flex items-center gap-2 rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
        state.status === "error"
          ? "border-rose-200 bg-rose-50/90 text-rose-800"
          : "border-emerald-200 bg-emerald-50/90 text-emerald-800"
      }`}
    >
      {state.status === "error" ? (
        <AlertCircle className="size-4 shrink-0 text-rose-600" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="size-4 shrink-0 text-emerald-600" aria-hidden="true" />
      )}
      <span>{state.message}</span>
    </motion.div>
  );
}
