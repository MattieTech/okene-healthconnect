"use client";

import { motion, useReducedMotion } from "framer-motion";
import { EASE_CINEMATIC, SPRING_GENTLE } from "@/components/motion/motion-config";
import { cn } from "@/lib/utils";

type IconProps = {
  className?: string;
};

/**
 * Precision dual-ring animated loader (replaces generic spinners in buttons & cards).
 */
export function AnimatedLoaderRing({ className }: IconProps) {
  const prefersReduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-4 shrink-0", className)}
    >
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeOpacity="0.2" strokeWidth="2.2" />
      <motion.circle
        cx="12"
        cy="12"
        r="9"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeDasharray="24 42"
        animate={prefersReduced ? undefined : { rotate: 360 }}
        transition={prefersReduced ? undefined : { duration: 0.9, repeat: Infinity, ease: "linear" }}
        style={{ originX: "12px", originY: "12px" }}
      />
    </svg>
  );
}

/**
 * Animated SVG path-drawing checkmark for confirmations and verified states.
 */
export function AnimatedSuccessCheck({ className }: IconProps) {
  const prefersReduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      <motion.circle
        cx="12"
        cy="12"
        r="9.5"
        stroke="currentColor"
        strokeWidth="1.8"
        initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.45, ease: EASE_CINEMATIC }}
      />
      <motion.path
        d="M8 12.5l2.7 2.7L16.5 9.4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
        animate={{ pathLength: 1, opacity: 1 }}
        transition={{ duration: 0.35, delay: 0.18, ease: EASE_CINEMATIC }}
      />
    </svg>
  );
}

/**
 * Animated security shield with path-drawn verification check (audit, RBAC, QR verification).
 */
export function AnimatedShieldIcon({ className }: IconProps) {
  const prefersReduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      <motion.path
        d="M12 2.75L4.75 5.8v5.55c0 4.65 3.1 8.85 7.25 10.15 4.15-1.3 7.25-5.5 7.25-10.15V5.8L12 2.75z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
        initial={prefersReduced ? false : { pathLength: 0.25, opacity: 0.6 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.65, ease: EASE_CINEMATIC }}
      />
      <motion.path
        d="M9.1 12.2l2 2 3.8-4"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={prefersReduced ? false : { pathLength: 0, opacity: 0 }}
        whileInView={{ pathLength: 1, opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, delay: 0.25, ease: EASE_CINEMATIC }}
      />
    </svg>
  );
}

/**
 * Animated clinical heartbeat waveform (patient vitals, live clinic status).
 */
export function AnimatedPulseIcon({ className }: IconProps) {
  const prefersReduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      <motion.path
        d="M3 12h3.6l2.1-5.5 3.4 11 2.4-7.5 1.9 2H21"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        initial={prefersReduced ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.85, ease: EASE_CINEMATIC }}
      />
    </svg>
  );
}

/**
 * Animated EHR document icon with progressive line draw (records, referrals, reports).
 */
export function AnimatedDocumentIcon({ className }: IconProps) {
  const prefersReduced = useReducedMotion();
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      <path
        d="M7 3.5h6.5L18.5 8.5V20a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 20V5A1.5 1.5 0 0 1 7 3.5z"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path d="M13.5 3.5V8.5H18.5" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
      <motion.path
        d="M8.5 12.5h7M8.5 16h5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        initial={prefersReduced ? false : { pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.55, delay: 0.15, ease: EASE_CINEMATIC }}
      />
    </svg>
  );
}

/**
 * Animated analytics bar chart (progressively rises on viewport entry).
 */
export function AnimatedChartIcon({ className }: IconProps) {
  const prefersReduced = useReducedMotion();
  const bars = [
    { x: 5, y: 13, h: 6, delay: 0.05 },
    { x: 10.5, y: 9, h: 10, delay: 0.14 },
    { x: 16, y: 5, h: 14, delay: 0.23 },
  ];
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn("size-5 shrink-0", className)}
    >
      {bars.map((bar) => (
        <motion.rect
          key={bar.x}
          x={bar.x}
          y={bar.y}
          width="3"
          height={bar.h}
          rx="1.2"
          fill="currentColor"
          initial={prefersReduced ? false : { scaleY: 0.15, opacity: 0.4 }}
          whileInView={{ scaleY: 1, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ ...SPRING_GENTLE, delay: bar.delay }}
          style={{ originY: "19px" }}
        />
      ))}
    </svg>
  );
}
