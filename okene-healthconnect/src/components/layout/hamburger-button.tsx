"use client";

import { motion, useReducedMotion } from "framer-motion";
import { DURATION, EASE_CINEMATIC, SPRING_SNAPPY } from "@/components/motion/motion-config";
import { cn } from "@/lib/utils";

type FuturisticHamburgerProps = {
  open: boolean;
  onClick: () => void;
  controlsId?: string;
  label?: string;
  className?: string;
  "data-tour"?: string;
};

/**
 * Futuristic 3-line hamburger icon:
 * - Line 1: 20px (full width)
 * - Line 2: 20px (exact same length as Line 1)
 * - Line 3: 14px (~70% of the first two lines, left-aligned)
 * Morphs into a symmetrical close X with coordinated translation, width expansion, rotation, and opacity.
 */
export function FuturisticHamburger({
  open,
  onClick,
  controlsId,
  label,
  className,
  "data-tour": dataTour,
}: FuturisticHamburgerProps) {
  const prefersReduced = useReducedMotion();

  const barTransition = prefersReduced
    ? { duration: 0 }
    : { duration: 0.42, ease: EASE_CINEMATIC };

  const springTransition = prefersReduced ? { duration: 0 } : SPRING_SNAPPY;

  return (
    <button
      type="button"
      data-tour={dataTour}
      aria-expanded={open}
      aria-controls={controlsId}
      aria-label={label ?? (open ? "Close navigation menu" : "Open navigation menu")}
      onClick={onClick}
      className={cn(
        "group relative inline-flex size-11 cursor-pointer items-center justify-center rounded-full border border-transparent text-ink transition-colors duration-200 hover:border-line hover:bg-soft/90 hover:text-berry active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
        open && "border-berry/25 bg-blush/70 text-berry",
        className,
      )}
    >
      <span className="relative flex h-4 w-5 flex-col justify-center" aria-hidden="true">
        {/* Line 1: Full length (20px) */}
        <motion.span
          className="absolute left-0 h-[1.75px] w-5 origin-center rounded-full bg-current"
          animate={
            open
              ? { y: 0, rotate: 45, scaleX: 1 }
              : { y: -5.5, rotate: 0, scaleX: 1 }
          }
          transition={springTransition}
        />

        {/* Line 2: Exact same length as Line 1 (20px) */}
        <motion.span
          className="absolute left-0 h-[1.75px] w-5 origin-left rounded-full bg-current"
          animate={
            open
              ? { opacity: 0, x: 6, scaleX: 0.15 }
              : { opacity: 1, x: 0, scaleX: 1 }
          }
          transition={
            prefersReduced
              ? { duration: 0 }
              : { duration: DURATION.fast, ease: EASE_CINEMATIC }
          }
        />

        {/* Line 3: ~70% of Line 1 & 2 (14px), expands to 20px when morphing into X */}
        <motion.span
          className="absolute left-0 h-[1.75px] origin-center rounded-full bg-current"
          initial={false}
          animate={
            open
              ? { y: 0, rotate: -45, width: 20 }
              : { y: 5.5, rotate: 0, width: 14 }
          }
          transition={barTransition}
        />
      </span>
    </button>
  );
}
