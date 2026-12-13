"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Lightbulb, Loader2, X } from "lucide-react";
import type { TourStep } from "@/lib/tour/types";

export type HighlightRect = {
  top: number;
  left: number;
  width: number;
  height: number;
};

type TourSpotlightOverlayProps = {
  active: boolean;
  step: TourStep | null;
  stepIndex: number;
  totalSteps: number;
  targetRect: HighlightRect | null;
  isNavigating: boolean;
  onNext: () => void;
  onBack: () => void;
  onSkip: () => void;
  onFinish: () => void;
};

type TooltipCoords = {
  top: number;
  left: number;
  width: number;
};

function computeTooltipPosition(
  targetRect: HighlightRect | null,
  tooltipWidth: number,
  tooltipHeight: number,
  preferredPlacement: TourStep["placement"] = "auto",
): TooltipCoords {
  const vw = typeof window !== "undefined" ? window.innerWidth : 1280;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const edgePad = 16;
  const gap = 16;

  // Mobile layout: dock cleanly opposite the target so it never overflows
  if (vw < 640) {
    const mobileWidth = Math.min(400, vw - 24);
    const mobileLeft = Math.round((vw - mobileWidth) / 2);
    if (!targetRect) {
      return {
        top: Math.max(edgePad, Math.round((vh - tooltipHeight) / 2)),
        left: mobileLeft,
        width: mobileWidth,
      };
    }
    const targetCenterY = targetRect.top + targetRect.height / 2;
    const placeTop = targetCenterY > vh * 0.48;
    const top = placeTop
      ? Math.max(edgePad, Math.min(targetRect.top - tooltipHeight - gap, vh - tooltipHeight - 84))
      : Math.min(vh - tooltipHeight - 84, Math.max(edgePad, targetRect.top + targetRect.height + gap));
    return {
      top: Math.max(edgePad, top),
      left: mobileLeft,
      width: mobileWidth,
    };
  }

  const width = Math.min(tooltipWidth, vw - edgePad * 2);

  if (!targetRect) {
    return {
      top: Math.max(edgePad, Math.round((vh - tooltipHeight) / 2)),
      left: Math.max(edgePad, Math.round((vw - width) / 2)),
      width,
    };
  }

  const spaceBelow = vh - (targetRect.top + targetRect.height) - edgePad;
  const spaceAbove = targetRect.top - edgePad;
  const spaceRight = vw - (targetRect.left + targetRect.width) - edgePad;
  const spaceLeft = targetRect.left - edgePad;

  const clampX = (x: number) => Math.max(edgePad, Math.min(x, vw - width - edgePad));
  const clampY = (y: number) => Math.max(edgePad, Math.min(y, vh - tooltipHeight - edgePad));

  const tryPlace = (side: "bottom" | "top" | "right" | "left"): TooltipCoords | null => {
    if (side === "bottom" && spaceBelow >= tooltipHeight + gap) {
      return {
        top: targetRect.top + targetRect.height + gap,
        left: clampX(targetRect.left + targetRect.width / 2 - width / 2),
        width,
      };
    }
    if (side === "top" && spaceAbove >= tooltipHeight + gap) {
      return {
        top: targetRect.top - tooltipHeight - gap,
        left: clampX(targetRect.left + targetRect.width / 2 - width / 2),
        width,
      };
    }
    if (side === "right" && spaceRight >= width + gap) {
      return {
        top: clampY(targetRect.top + targetRect.height / 2 - tooltipHeight / 2),
        left: targetRect.left + targetRect.width + gap,
        width,
      };
    }
    if (side === "left" && spaceLeft >= width + gap) {
      return {
        top: clampY(targetRect.top + targetRect.height / 2 - tooltipHeight / 2),
        left: targetRect.left - width - gap,
        width,
      };
    }
    return null;
  };

  const order: ("bottom" | "top" | "right" | "left")[] =
    preferredPlacement && preferredPlacement !== "auto"
      ? [
          preferredPlacement,
          ...(["bottom", "top", "right", "left"] as const).filter((s) => s !== preferredPlacement),
        ]
      : ["bottom", "right", "top", "left"];

  for (const side of order) {
    const coords = tryPlace(side);
    if (coords) return coords;
  }

  // Fallback: place in whichever vertical half has more room
  if (spaceBelow >= spaceAbove) {
    return {
      top: clampY(targetRect.top + targetRect.height + gap),
      left: clampX(targetRect.left + targetRect.width / 2 - width / 2),
      width,
    };
  }
  return {
    top: clampY(targetRect.top - tooltipHeight - gap),
    left: clampX(targetRect.left + targetRect.width / 2 - width / 2),
    width,
  };
}

export function TourSpotlightOverlay({
  active,
  step,
  stepIndex,
  totalSteps,
  targetRect,
  isNavigating,
  onNext,
  onBack,
  onSkip,
  onFinish,
}: TourSpotlightOverlayProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [coords, setCoords] = useState<TooltipCoords>({ top: 120, left: 24, width: 380 });

  const isLastStep = stepIndex >= totalSteps - 1;
  const progressPct = totalSteps > 0 ? Math.round(((stepIndex + 1) / totalSteps) * 100) : 0;

  const updatePosition = useCallback(() => {
    const height = cardRef.current?.offsetHeight || 290;
    const next = computeTooltipPosition(targetRect, 388, height, step?.placement ?? "auto");
    setCoords(next);
  }, [targetRect, step?.placement]);

  useLayoutEffect(() => {
    if (!active) return;
    updatePosition();
  }, [active, stepIndex, targetRect, updatePosition]);

  useEffect(() => {
    if (!active) return;
    const handleResize = () => updatePosition();
    window.addEventListener("resize", handleResize);
    window.addEventListener("scroll", handleResize, true);
    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("scroll", handleResize, true);
    };
  }, [active, updatePosition]);

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onSkip();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (isLastStep) onFinish();
        else onNext();
      } else if (e.key === "ArrowLeft" && stepIndex > 0) {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [active, isLastStep, onBack, onFinish, onNext, onSkip, stepIndex]);

  if (!active || !step) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[95] pointer-events-none" aria-live="polite">
        {/* Dark backdrop with crisp SVG spotlight cutout */}
        <svg
          className="fixed inset-0 h-full w-full pointer-events-auto"
          onClick={onSkip}
          aria-hidden="true"
        >
          <defs>
            <mask id="ohc-tour-spotlight-mask">
              <rect x="0" y="0" width="100%" height="100%" fill="white" />
              {targetRect && (
                <rect
                  x={targetRect.left}
                  y={targetRect.top}
                  width={Math.max(0, targetRect.width)}
                  height={Math.max(0, targetRect.height)}
                  rx={18}
                  ry={18}
                  fill="black"
                />
              )}
            </mask>
          </defs>
          <rect
            x="0"
            y="0"
            width="100%"
            height="100%"
            fill="rgba(28, 17, 25, 0.68)"
            mask="url(#ohc-tour-spotlight-mask)"
          />
        </svg>

        {/* Animated highlight ring around the spotlighted element */}
        {targetRect && (
          <motion.div
            aria-hidden="true"
            initial={false}
            animate={{
              top: targetRect.top,
              left: targetRect.left,
              width: targetRect.width,
              height: targetRect.height,
            }}
            transition={{ type: "spring", stiffness: 320, damping: 30 }}
            className="fixed z-[96] rounded-[18px] ring-2 ring-accent shadow-[0_0_0_4px_rgba(232,62,120,0.22)] pointer-events-none"
          />
        )}

        {/* Floating interactive tooltip card */}
        <motion.div
          ref={cardRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ohc-tour-step-title"
          aria-describedby="ohc-tour-step-desc"
          initial={{ opacity: 0, scale: 0.96, y: 10 }}
          animate={{
            opacity: 1,
            scale: 1,
            y: 0,
            top: coords.top,
            left: coords.left,
            width: coords.width,
          }}
          exit={{ opacity: 0, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 310, damping: 28 }}
          onClick={(e) => e.stopPropagation()}
          className="fixed z-[98] pointer-events-auto overflow-hidden rounded-3xl border border-line bg-white/98 shadow-lift backdrop-blur-md"
        >
          {/* Animated top progress bar */}
          <div className="h-1.5 w-full bg-blush">
            <motion.div
              className="h-full bg-gradient-to-r from-accent to-berry"
              initial={false}
              animate={{ width: `${progressPct}%` }}
              transition={{ duration: 0.3, ease: "easeOut" }}
            />
          </div>

          <div className="p-5 sm:p-6">
            {/* Step badge + close/skip */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-extrabold text-berry">
                  <Compass className="size-3" aria-hidden="true" />
                  <span>
                    Step {stepIndex + 1} of {totalSteps}
                  </span>
                </span>
                {step.badge && (
                  <span className="inline-flex items-center rounded-full border border-line bg-warm px-2.5 py-0.5 text-[11px] font-semibold text-muted">
                    {step.badge}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={onSkip}
                aria-label="Close tour"
                className="inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-soft hover:text-berry"
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>

            {/* Step Title & Description */}
            <div className="mt-3">
              <h3 id="ohc-tour-step-title" className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
                {step.title}
              </h3>

              {isNavigating ? (
                <div className="mt-3 flex items-center gap-2 rounded-2xl border border-line bg-warm px-3.5 py-3 text-xs font-semibold text-berry">
                  <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  <span>Navigating to this section...</span>
                </div>
              ) : (
                <>
                  <p id="ohc-tour-step-desc" className="mt-1.5 text-sm leading-relaxed text-muted">
                    {step.description}
                  </p>
                  {step.howToUse && (
                    <div className="mt-3 rounded-2xl border border-berry/15 bg-soft/80 px-3.5 py-2.5">
                      <p className="flex items-start gap-2 text-xs leading-relaxed text-ink">
                        <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-berry" aria-hidden="true" />
                        <span>
                          <strong className="font-bold text-berry">How to use: </strong>
                          {step.howToUse}
                        </span>
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Step dots */}
            <div className="mt-4 flex items-center gap-1" aria-hidden="true">
              {Array.from({ length: totalSteps }).map((_, idx) => (
                <span
                  key={idx}
                  className={
                    idx === stepIndex
                      ? "h-1.5 w-5 rounded-full bg-berry transition-all duration-200"
                      : idx < stepIndex
                        ? "h-1.5 w-1.5 rounded-full bg-accent/65 transition-all duration-200"
                        : "h-1.5 w-1.5 rounded-full bg-line transition-all duration-200"
                  }
                />
              ))}
            </div>

            {/* Footer Controls */}
            <div className="mt-4 flex items-center justify-between gap-2 border-t border-line pt-3.5">
              <button
                type="button"
                onClick={onSkip}
                className="cursor-pointer rounded-full px-2.5 py-1.5 text-xs font-bold text-muted transition-colors hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                Skip Tour
              </button>

              <div className="flex items-center gap-2">
                {stepIndex > 0 && (
                  <button
                    type="button"
                    onClick={onBack}
                    disabled={isNavigating}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3.5 text-xs font-bold text-ink transition-colors hover:border-berry/35 hover:bg-soft hover:text-berry disabled:opacity-50"
                  >
                    <ArrowLeft className="size-3.5" aria-hidden="true" />
                    <span>Back</span>
                  </button>
                )}

                {isLastStep ? (
                  <button
                    type="button"
                    onClick={onFinish}
                    disabled={isNavigating}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white shadow-soft transition-all hover:bg-berry-dark active:scale-[0.98] disabled:opacity-50"
                  >
                    <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    <span>Finish Tour</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={onNext}
                    disabled={isNavigating}
                    className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full bg-berry px-4 text-xs font-bold text-white shadow-soft transition-all hover:bg-berry-dark active:scale-[0.98] disabled:opacity-50"
                  >
                    <span>Next</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
