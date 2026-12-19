"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2 } from "lucide-react";
import type { GuidedTourProgressMap, GuidedTourStatus, UserProfileSummary } from "@/lib/auth/server";
import { getRoleTourConfig } from "@/lib/tour/role-tours";
import { dispatchTourEvent, TOUR_EVENTS } from "@/lib/tour/tour-events";
import { TourHelpModal } from "./tour-help-modal";
import { TourSpotlightOverlay, type HighlightRect } from "./tour-spotlight-overlay";
import { TourWelcomeModal } from "./tour-welcome-modal";

const NON_AUTO_LAUNCH_PREFIXES = [
  "/login",
  "/staff/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/patient/onboarding",
  "/auth/",
  "/centres",
  "/privacy",
  "/terms",
  "/waiting-room",
  "/verify-card",
  "/v/",
  "/offline",
];

function isAutoLaunchRoute(pathname: string): boolean {
  if (!pathname || pathname === "/") return false;
  return !NON_AUTO_LAUNCH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix),
  );
}

function isElementVisible(el: Element | null): el is HTMLElement {
  if (!el || !(el instanceof HTMLElement)) return false;
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 && rect.height === 0) return false;
  const style = window.getComputedStyle(el);
  return style.display !== "none" && style.visibility !== "hidden" && style.opacity !== "0";
}

function findVisibleTarget(selector: string, fallbackSelector?: string): HTMLElement | null {
  try {
    const primaryList = Array.from(document.querySelectorAll(selector));
    const visiblePrimary = primaryList.find((el) => isElementVisible(el));
    if (visiblePrimary) return visiblePrimary;

    if (fallbackSelector) {
      const fallbackList = Array.from(document.querySelectorAll(fallbackSelector));
      const visibleFallback = fallbackList.find((el) => isElementVisible(el));
      if (visibleFallback) return visibleFallback;
    }
  } catch {
    return null;
  }
  return null;
}

function expandAncestorDetails(el: HTMLElement) {
  let parent: HTMLElement | null = el.parentElement;
  while (parent) {
    if (parent.tagName.toLowerCase() === "details") {
      (parent as HTMLDetailsElement).open = true;
    }
    parent = parent.parentElement;
  }
}

export function GuidedTourProvider({ profile }: { profile: UserProfileSummary }) {
  const pathname = usePathname() || "/";
  const router = useRouter();
  const tourConfig = useMemo(() => getRoleTourConfig(profile.role), [profile.role]);

  const [progressMap, setProgressMap] = useState<GuidedTourProgressMap>(
    profile.guidedTourProgress ?? {},
  );
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const [tourActive, setTourActive] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [targetRect, setTargetRect] = useState<HighlightRect | null>(null);
  const [isNavigating, setIsNavigating] = useState(false);
  const [completionToast, setCompletionToast] = useState(false);

  const autoLaunchedRef = useRef(false);
  const activeElementRef = useRef<HTMLElement | null>(null);

  const roleProgress = progressMap[profile.role];
  const currentStep = tourConfig.steps[stepIndex] ?? null;

  const persistProgress = useCallback(
    async (status: GuidedTourStatus, currentStepIdx: number) => {
      const nowIso = new Date().toISOString();
      setProgressMap((prev) => {
        const next: GuidedTourProgressMap = {
          ...prev,
          [profile.role]: {
            status,
            current_step: currentStepIdx,
            total_steps: tourConfig.steps.length,
            completed_at: status === "completed" ? nowIso : prev[profile.role]?.completed_at ?? null,
            skipped_at: status === "skipped" ? nowIso : prev[profile.role]?.skipped_at ?? null,
            updated_at: nowIso,
          },
        };
        return next;
      });

      try {
        await fetch("/api/auth/guided-tour", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            role: profile.role,
            status,
            current_step: currentStepIdx,
            total_steps: tourConfig.steps.length,
          }),
        });
        dispatchTourEvent(TOUR_EVENTS.PROGRESS_UPDATED, { role: profile.role, status });
      } catch {
        // Non-blocking: local state remains updated
      }
    },
    [profile.role, tourConfig.steps.length],
  );

  // Sync if profile prop updates
  useEffect(() => {
    if (!profile.guidedTourProgress) return;
    const timer = window.setTimeout(() => {
      setProgressMap(profile.guidedTourProgress!);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [profile.guidedTourProgress]);

  // Auto-launch Welcome Modal for first-time users on protected workspace routes
  useEffect(() => {
    if (autoLaunchedRef.current) return;
    if (!isAutoLaunchRoute(pathname)) return;
    if (tourActive || welcomeOpen) return;

    const status = roleProgress?.status;
    if (!status || status === "not_started") {
      autoLaunchedRef.current = true;
      const timer = window.setTimeout(() => {
        setWelcomeOpen(true);
      }, 450);
      return () => window.clearTimeout(timer);
    }
  }, [pathname, roleProgress?.status, tourActive, welcomeOpen]);

  // Listen for global tour triggers (from WorkspaceHeader, Help buttons, etc.)
  useEffect(() => {
    const handleStart = (e: Event) => {
      const custom = e as CustomEvent<{ showWelcome?: boolean } | undefined>;
      setHelpOpen(false);
      if (custom.detail?.showWelcome) {
        setWelcomeOpen(true);
      } else {
        setWelcomeOpen(false);
        setStepIndex(0);
        setTourActive(true);
        void persistProgress("in_progress", 0);
      }
    };

    const handleJump = (e: Event) => {
      const custom = e as CustomEvent<{ stepIndex?: number }>;
      const idx = Math.max(0, Math.min(custom.detail?.stepIndex ?? 0, tourConfig.steps.length - 1));
      setHelpOpen(false);
      setWelcomeOpen(false);
      setStepIndex(idx);
      setTourActive(true);
      void persistProgress("in_progress", idx);
    };

    const handleOpenHelp = () => {
      setHelpOpen(true);
    };

    window.addEventListener(TOUR_EVENTS.START_TOUR, handleStart);
    window.addEventListener(TOUR_EVENTS.JUMP_TO_STEP, handleJump);
    window.addEventListener(TOUR_EVENTS.OPEN_HELP, handleOpenHelp);
    return () => {
      window.removeEventListener(TOUR_EVENTS.START_TOUR, handleStart);
      window.removeEventListener(TOUR_EVENTS.JUMP_TO_STEP, handleJump);
      window.removeEventListener(TOUR_EVENTS.OPEN_HELP, handleOpenHelp);
    };
  }, [persistProgress, tourConfig.steps.length]);

  const measureElement = useCallback((el: HTMLElement, padding: number): HighlightRect => {
    const rect = el.getBoundingClientRect();
    return {
      top: Math.max(4, rect.top - padding),
      left: Math.max(4, rect.left - padding),
      width: rect.width + padding * 2,
      height: rect.height + padding * 2,
    };
  }, []);

  // Resolve target element, handle cross-page navigation, navGroup switching, & smooth auto-scroll
  useEffect(() => {
    if (!tourActive || !currentStep) {
      activeElementRef.current = null;
      const resetTimer = window.setTimeout(() => {
        setTargetRect(null);
        setIsNavigating(false);
      }, 0);
      return () => window.clearTimeout(resetTimer);
    }

    let cancelled = false;
    let pollTimer: number | undefined;
    let scrollTimer: number | undefined;

    if (currentStep.route && pathname !== currentStep.route) {
      activeElementRef.current = null;
      const navTimer = window.setTimeout(() => {
        setIsNavigating(true);
        setTargetRect(null);
      }, 0);
      router.push(currentStep.route);
      return () => window.clearTimeout(navTimer);
    }

    if (currentStep.navGroup) {
      dispatchTourEvent(TOUR_EVENTS.SELECT_NAV_GROUP, { groupId: currentStep.navGroup });
    }

    const padding = currentStep.padding ?? 10;
    let attempts = 0;
    const maxAttempts = 28; // ~2.2s max wait for route/DOM mount

    const locateAndHighlight = () => {
      if (cancelled) return;
      const el = findVisibleTarget(currentStep.target, currentStep.fallbackTarget);
      if (!el) {
        attempts += 1;
        if (attempts < maxAttempts) {
          pollTimer = window.setTimeout(locateAndHighlight, 80);
        } else {
          // Graceful fallback: show centered card if element doesn't exist in current view
          setIsNavigating(false);
          setTargetRect(null);
          activeElementRef.current = null;
        }
        return;
      }

      setIsNavigating(false);
      expandAncestorDetails(el);
      activeElementRef.current = el;

      const rect = el.getBoundingClientRect();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const topSafe = vw < 640 ? 78 : 116; // Sticky WorkspaceHeader height
      const tooltipReserve = vw < 640 ? 275 : 300;
      const hasSideRoom = rect.width < vw - 390;

      // Check whether the element is already positioned with enough room for the tooltip
      const spaceBelow = vh - rect.bottom - 16;
      const spaceAbove = rect.top - topSafe;
      const hasVerticalRoom = spaceBelow >= tooltipReserve || spaceAbove >= tooltipReserve;
      const isOffscreen = rect.top < topSafe || rect.bottom > vh - 20;
      const needsScroll = isOffscreen || (!hasSideRoom && !hasVerticalRoom);

      if (needsScroll) {
        if (rect.height <= vh - topSafe - tooltipReserve) {
          // Scroll so target sits right below the header, leaving the lower viewport open for the tooltip
          const targetScrollY = Math.max(0, window.scrollY + rect.top - topSafe - 8);
          window.scrollTo({ top: targetScrollY, behavior: "smooth" });
        } else {
          // Tall section: align top cleanly below sticky header
          const targetScrollY = Math.max(0, window.scrollY + rect.top - topSafe);
          window.scrollTo({ top: targetScrollY, behavior: "smooth" });
        }
        scrollTimer = window.setTimeout(() => {
          if (cancelled) return;
          setTargetRect(measureElement(el, padding));
          window.setTimeout(() => {
            if (!cancelled && isElementVisible(el)) {
              setTargetRect(measureElement(el, padding));
            }
          }, 220);
        }, 380);
      } else {
        setTargetRect(measureElement(el, padding));
      }
    };

    // Short delay allows navGroup or page transition to paint
    pollTimer = window.setTimeout(locateAndHighlight, 60);

    return () => {
      cancelled = true;
      if (pollTimer) window.clearTimeout(pollTimer);
      if (scrollTimer) window.clearTimeout(scrollTimer);
    };
  }, [tourActive, currentStep, pathname, router, measureElement]);

  // Keep spotlight rect synced on scroll & resize
  useEffect(() => {
    if (!tourActive || !currentStep) return;
    const padding = currentStep.padding ?? 10;

    const syncRect = () => {
      const el = activeElementRef.current;
      if (el && isElementVisible(el)) {
        setTargetRect(measureElement(el, padding));
      }
    };

    window.addEventListener("scroll", syncRect, true);
    window.addEventListener("resize", syncRect);
    return () => {
      window.removeEventListener("scroll", syncRect, true);
      window.removeEventListener("resize", syncRect);
    };
  }, [tourActive, currentStep, measureElement]);

  const handleStartFromWelcome = useCallback(() => {
    setWelcomeOpen(false);
    setStepIndex(0);
    setTourActive(true);
    void persistProgress("in_progress", 0);
  }, [persistProgress]);

  const handleSkip = useCallback(() => {
    setWelcomeOpen(false);
    setTourActive(false);
    setTargetRect(null);
    void persistProgress("skipped", stepIndex);
  }, [persistProgress, stepIndex]);

  const handleNext = useCallback(() => {
    const nextIdx = stepIndex + 1;
    if (nextIdx < tourConfig.steps.length) {
      setStepIndex(nextIdx);
      void persistProgress("in_progress", nextIdx);
    }
  }, [persistProgress, stepIndex, tourConfig.steps.length]);

  const handleBack = useCallback(() => {
    const prevIdx = Math.max(0, stepIndex - 1);
    setStepIndex(prevIdx);
    void persistProgress("in_progress", prevIdx);
  }, [persistProgress, stepIndex]);

  const handleFinish = useCallback(() => {
    setTourActive(false);
    setTargetRect(null);
    void persistProgress("completed", tourConfig.steps.length - 1);
    setCompletionToast(true);
    window.setTimeout(() => {
      setCompletionToast(false);
    }, 4500);
  }, [persistProgress, tourConfig.steps.length]);

  return (
    <>
      <TourWelcomeModal
        open={welcomeOpen}
        firstName={profile.firstName}
        tourConfig={tourConfig}
        onStart={handleStartFromWelcome}
        onSkip={handleSkip}
      />

      <TourSpotlightOverlay
        active={tourActive}
        step={currentStep}
        stepIndex={stepIndex}
        totalSteps={tourConfig.steps.length}
        targetRect={targetRect}
        isNavigating={isNavigating}
        onNext={handleNext}
        onBack={handleBack}
        onSkip={handleSkip}
        onFinish={handleFinish}
      />

      <TourHelpModal
        open={helpOpen}
        tourConfig={tourConfig}
        progress={roleProgress}
        onClose={() => setHelpOpen(false)}
        onStartFullTour={() => {
          setHelpOpen(false);
          setStepIndex(0);
          setTourActive(true);
          void persistProgress("in_progress", 0);
        }}
        onJumpToStep={(idx) => {
          setHelpOpen(false);
          setStepIndex(idx);
          setTourActive(true);
          void persistProgress("in_progress", idx);
        }}
      />

      <AnimatePresence>
        {completionToast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            className="fixed right-4 bottom-20 z-[99] flex max-w-sm items-center gap-3 rounded-2xl border border-emerald-200 bg-white px-4 py-3 shadow-lift md:bottom-6"
          >
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <CheckCircle2 className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-extrabold text-ink">Tour Completed!</p>
              <p className="text-[11px] text-muted">
                You can restart the walkthrough anytime from <strong>Take a Tour</strong> in the header.
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
