"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, CheckCircle2, Compass, ShieldCheck, X } from "lucide-react";
import type { RoleTourConfig } from "@/lib/tour/types";

type TourWelcomeModalProps = {
  open: boolean;
  firstName: string;
  tourConfig: RoleTourConfig;
  onStart: () => void;
  onSkip: () => void;
};

export function TourWelcomeModal({
  open,
  firstName,
  tourConfig,
  onStart,
  onSkip,
}: TourWelcomeModalProps) {
  const displayName = firstName.trim();
  const greeting = displayName
    ? `Welcome to Okene HealthConnect, ${displayName}!`
    : "Welcome to Okene HealthConnect!";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-welcome-title"
          aria-describedby="tour-welcome-desc"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#1e1520]/65 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            className="relative w-full max-w-lg overflow-hidden rounded-3xl border border-line bg-white shadow-lift"
          >
            {/* Top Okene light-pink header */}
            <div className="relative border-b border-line bg-gradient-to-br from-soft via-blush to-[#fbd2e3] px-6 pt-7 pb-6 text-ink sm:px-8">
              <button
                type="button"
                onClick={onSkip}
                aria-label="Skip welcome tour"
                className="absolute top-4 right-4 inline-flex size-8 cursor-pointer items-center justify-center rounded-full bg-white/80 text-muted transition-colors hover:bg-white hover:text-berry"
              >
                <X className="size-4" aria-hidden="true" />
              </button>

              <div className="inline-flex items-center gap-2 rounded-full border border-berry/15 bg-white/90 px-3 py-1 text-xs font-bold text-berry shadow-xs">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
                <span>{tourConfig.roleTitle}</span>
              </div>

              <div className="mt-4 flex items-center gap-3.5">
                <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-white text-berry shadow-soft ring-1 ring-berry/15">
                  <Compass className="size-6" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="tour-welcome-title" className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
                    {greeting}
                  </h2>
                  <p className="mt-0.5 text-xs font-semibold text-berry">
                    {tourConfig.steps.length} guided steps · {tourConfig.estimatedTime}
                  </p>
                </div>
              </div>
            </div>

            {/* Body */}
            <div className="px-6 py-6 sm:px-8">
              <p id="tour-welcome-desc" className="text-sm leading-relaxed text-ink sm:text-base">
                {tourConfig.welcomeDescription}
              </p>

              <div className="mt-4 rounded-2xl border border-line bg-warm p-4">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-berry">
                  <CheckCircle2 className="size-3.5 text-berry" aria-hidden="true" />
                  What you&apos;ll learn in this walkthrough
                </p>
                <ul className="mt-2.5 grid grid-cols-1 gap-1.5 text-xs text-muted sm:grid-cols-2">
                  {tourConfig.steps.slice(0, 4).map((step) => (
                    <li key={step.id} className="flex items-start gap-2">
                      <span className="mt-1.5 size-1.5 shrink-0 rounded-full bg-accent" aria-hidden="true" />
                      <span className="font-medium text-ink">{step.title}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <button
                  type="button"
                  onClick={onSkip}
                  className="inline-flex h-11 cursor-pointer items-center justify-center rounded-full border border-line bg-white px-5 text-sm font-bold text-muted transition-colors hover:border-berry/30 hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  Skip for Now
                </button>
                <button
                  type="button"
                  onClick={onStart}
                  className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-berry px-6 text-sm font-bold text-white shadow-soft transition-all hover:bg-berry-dark active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  <span>Start Tour</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
