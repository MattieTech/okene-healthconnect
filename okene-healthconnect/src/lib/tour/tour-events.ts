"use client";

export const TOUR_EVENTS = {
  START_TOUR: "ohc:tour:start",
  JUMP_TO_STEP: "ohc:tour:jump-step",
  OPEN_HELP: "ohc:tour:open-help",
  SELECT_NAV_GROUP: "ohc:tour:select-nav-group",
  OPEN_MOBILE_NAV: "ohc:tour:open-mobile-nav",
  PROGRESS_UPDATED: "ohc:tour:progress-updated",
} as const;

export function dispatchTourEvent<T = unknown>(name: string, detail?: T) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(name, { detail }));
}
