import type { Transition } from "framer-motion";

/**
 * Okene HealthConnect — Motion Design System
 *
 * Calibrated for a calm, trustworthy healthcare experience:
 * - Natural deceleration (no generic bounce or overshoot)
 * - GPU-composited properties only (transform, opacity)
 * - Short, responsive durations on mobile and mid-range Android devices
 */

export const EASE_CALM = [0.22, 1, 0.36, 1] as const;
export const EASE_SOFT = [0.4, 0, 0.2, 1] as const;

export const DURATION = {
  fast: 0.18,
  base: 0.36,
  slow: 0.54,
} as const;

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 340,
  damping: 32,
  mass: 0.85,
};

export const SPRING_PRESS: Transition = {
  type: "spring",
  stiffness: 460,
  damping: 32,
};

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.16,
} as const;
