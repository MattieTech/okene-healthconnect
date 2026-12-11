import type { Transition } from "framer-motion";

/**
 * Okene HealthConnect — Motion Design System
 *
 * Calibrated for a smooth, deliberate healthcare experience:
 * - Micro-interactions: 200–300ms
 * - Dropdowns & menus: 250–400ms
 * - Card entrances: 450–650ms
 * - Larger section reveals: 550–800ms
 */

export const EASE_CALM = [0.22, 1, 0.36, 1] as const;
export const EASE_SOFT = [0.4, 0, 0.2, 1] as const;

export const DURATION = {
  fast: 0.24,
  base: 0.52,
  slow: 0.68,
} as const;

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 240,
  damping: 28,
  mass: 0.9,
};

export const SPRING_PRESS: Transition = {
  type: "spring",
  stiffness: 360,
  damping: 30,
};

export const VIEWPORT_ONCE = {
  once: true,
  amount: 0.14,
} as const;
