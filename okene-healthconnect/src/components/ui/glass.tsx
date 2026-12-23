"use client";

import { useEffect, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import { DURATION, EASE_CALM, EASE_CINEMATIC, SPRING_GENTLE } from "@/components/motion/motion-config";
import { cn } from "@/lib/utils";

type GlassCardProps = {
  children: ReactNode;
  className?: string;
  tone?: "default" | "strong" | "blush";
  hover?: boolean;
};

export function GlassCard({
  children,
  className,
  tone = "default",
  hover = false,
}: GlassCardProps) {
  const toneClass =
    tone === "strong"
      ? "glass-panel-strong"
      : tone === "blush"
        ? "glass-blush"
        : "glass-panel";

  return (
    <div
      className={cn(
        "rounded-3xl transition-[box-shadow,transform,border-color] duration-300 ease-out",
        toneClass,
        hover && "hover:-translate-y-0.5 hover:border-berry/25 hover:shadow-lift",
        className,
      )}
    >
      {children}
    </div>
  );
}

type GlassModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidthClass?: string;
};

export function GlassModal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidthClass = "max-w-xl",
}: GlassModalProps) {
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          <motion.div
            aria-hidden="true"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: prefersReduced ? 0 : 0.28, ease: EASE_CINEMATIC }}
            className="fixed inset-0 bg-ink/35 backdrop-blur-md"
          />

          <motion.div
            initial={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 0, y: 18, scale: 0.96, filter: "blur(6px)" }
            }
            animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
            exit={
              prefersReduced
                ? { opacity: 0 }
                : { opacity: 0, y: 12, scale: 0.97, filter: "blur(4px)" }
            }
            transition={
              prefersReduced
                ? { duration: 0 }
                : { duration: 0.36, ease: EASE_CINEMATIC }
            }
            className={cn(
              "glass-panel-strong relative z-10 max-h-[88dvh] w-full overflow-y-auto rounded-[1.75rem] p-5 shadow-lift sm:p-6",
              maxWidthClass,
            )}
          >
            <div className="flex items-start justify-between gap-3 border-b border-line/70 pb-3.5">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-ink sm:text-lg">{title}</h2>
                {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close modal"
                className="inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full border border-line/80 bg-white/80 text-muted transition-colors hover:bg-soft hover:text-berry"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-4">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export type AnimatedTabItem<T extends string> = {
  id: T;
  label: string;
  badge?: string | number;
  icon?: ReactNode;
};

export function AnimatedTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  layoutId = "glass-tab-pill",
  className,
}: {
  tabs: AnimatedTabItem<T>[];
  activeTab: T;
  onChange: (id: T) => void;
  layoutId?: string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <div
      role="tablist"
      className={cn(
        "glass-panel inline-flex flex-wrap items-center gap-1 rounded-2xl p-1.5",
        className,
      )}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeTab;
        return (
          <button
            key={tab.id}
            role="tab"
            type="button"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
              active ? "text-white" : "text-ink/80 hover:text-berry",
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
                aria-hidden="true"
                className="absolute inset-0 rounded-xl bg-berry shadow-soft"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {tab.icon}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    active ? "bg-white/20 text-white" : "bg-blush text-berry",
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function ExpandingPanel({
  open,
  children,
  className,
}: {
  open: boolean;
  children: ReactNode;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
          transition={{ duration: prefersReduced ? 0 : DURATION.fast, ease: EASE_CALM }}
          className={cn("overflow-hidden", className)}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function GlassSkeleton({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "animate-pulse rounded-2xl border border-line/60 bg-gradient-to-r from-white/70 via-blush/40 to-white/70",
        className,
      )}
    />
  );
}
