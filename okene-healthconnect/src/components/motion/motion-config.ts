import type { Transition } from "framer-motion";

/**
 * Okene HealthConnect — Global Motion Design System
 *
 * Engineered for a fluid, futuristic, high-precision healthcare interface:
 * - Micro-interactions & press feedback: 180–280ms
 * - Menus, drawers & modals: 320–550ms
 * - Route & layer transitions: 380ms
 * - Scroll-triggered section & card reveals: 480–720ms
 */

export const EASE_CALM = [0.22, 1, 0.36, 1] as const;
export const EASE_SOFT = [0.4, 0, 0.2, 1] as const;
export const EASE_CINEMATIC = [0.16, 1, 0.3, 1] as const;
export const EASE_EXPO = [0.19, 1, 0.22, 1] as const;

export const DURATION = {
  instant: 0.16,
  fast: 0.24,
  base: 0.48,
  slow: 0.68,
  cinematic: 0.85,
} as const;

export const SPRING_GENTLE: Transition = {
  type: "spring",
  stiffness: 240,
  damping: 28,
  mass: 0.9,
};

export const SPRING_SNAPPY: Transition = {
  type: "spring",
  stiffness: 380,
  damping: 32,
  mass: 0.8,
};

export const SPRING_MAGNETIC: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 20,
  mass: 0.5,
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

export type RevealDirection = "bottom" | "left" | "right" | "scale" | "none";

export function getDirectionalOffset(direction: RevealDirection, distance = 22) {
  switch (direction) {
    case "left":
      return { x: -distance, y: 0, scale: 1 };
    case "right":
      return { x: distance, y: 0, scale: 1 };
    case "scale":
      return { x: 0, y: 12, scale: 0.95 };
    case "none":
      return { x: 0, y: 0, scale: 1 };
    case "bottom":
    default:
      return { x: 0, y: distance, scale: 1 };
  }
}
