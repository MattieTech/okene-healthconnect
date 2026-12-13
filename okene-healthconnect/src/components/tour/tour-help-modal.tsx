"use client";

import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, BookOpen, CheckCircle2, Compass, Play, RotateCcw, SkipForward, X } from "lucide-react";
import type { GuidedTourRoleProgress } from "@/lib/auth/server";
import type { RoleTourConfig } from "@/lib/tour/types";

type TourHelpModalProps = {
  open: boolean;
  tourConfig: RoleTourConfig;
  progress: GuidedTourRoleProgress | undefined;
  onClose: () => void;
  onStartFullTour: () => void;
  onJumpToStep: (stepIndex: number) => void;
};

export function TourHelpModal({
  open,
  tourConfig,
  progress,
  onClose,
  onStartFullTour,
  onJumpToStep,
}: TourHelpModalProps) {
  const status = progress?.status ?? "not_started";

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="tour-help-modal-title"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={onClose}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#1e1520]/60 p-4 backdrop-blur-xs"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={{ type: "spring", stiffness: 320, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-lift"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-line bg-warm px-6 py-5">
              <div className="flex items-start gap-3">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-blush text-berry">
                  <BookOpen className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="tour-help-modal-title" className="text-lg font-extrabold text-ink">
                    Help &amp; Guided Tutorials
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    {tourConfig.roleTitle} · {tourConfig.steps.length} interactive guides
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close help and tutorials"
                className="inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-muted transition-colors hover:border-berry/30 hover:text-berry"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {/* Full tour status card */}
              <div className="rounded-2xl border border-berry/20 bg-soft p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-berry">
                    <Compass className="size-3.5" aria-hidden="true" />
                    Interactive Product Tour
                  </span>

                  {status === "completed" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      <CheckCircle2 className="size-3" aria-hidden="true" />
                      Completed
                    </span>
                  ) : status === "skipped" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      <SkipForward className="size-3" aria-hidden="true" />
                      Skipped Earlier
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-bold text-berry">
                      Ready to Start
                    </span>
                  )}
                </div>

                <p className="mt-2 text-sm leading-relaxed text-ink">
                  Take the full step-by-step walkthrough to see how every tool in your{" "}
                  <strong>{tourConfig.roleTitle}</strong> workspace works.
                </p>

                <button
                  type="button"
                  onClick={onStartFullTour}
                  className="mt-4 inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-berry px-5 text-xs font-bold text-white shadow-soft transition-all hover:bg-berry-dark active:scale-[0.98]"
                >
                  {status === "completed" ? (
                    <>
                      <RotateCcw className="size-3.5" aria-hidden="true" />
                      <span>Restart Full Guided Tour</span>
                    </>
                  ) : (
                    <>
                      <Play className="size-3.5" aria-hidden="true" />
                      <span>Start Full Guided Tour</span>
                    </>
                  )}
                </button>
              </div>

              {/* Individual Feature Guides */}
              <div>
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-muted">
                  Individual Feature Guides (Jump to Any Step)
                </h3>
                <div className="mt-2.5 space-y-2">
                  {tourConfig.steps.map((step, index) => (
                    <button
                      key={step.id}
                      type="button"
                      onClick={() => onJumpToStep(index)}
                      className="group flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border border-line bg-white p-3.5 text-left transition-all hover:border-berry/35 hover:bg-warm hover:shadow-xs"
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-blush text-xs font-extrabold text-berry transition-colors group-hover:bg-berry group-hover:text-white">
                          {index + 1}
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-ink group-hover:text-berry">{step.title}</p>
                            {step.badge && (
                              <span className="rounded-full bg-soft px-2 py-0.5 text-[10px] font-semibold text-berry">
                                {step.badge}
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 line-clamp-2 text-xs text-muted">{step.description}</p>
                        </div>
                      </div>
                      <ArrowRight
                        className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-berry"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
