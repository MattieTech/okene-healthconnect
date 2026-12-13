"use client";

import { Compass } from "lucide-react";
import { dispatchTourEvent, TOUR_EVENTS } from "@/lib/tour/tour-events";

export function TourTriggerButton({
  label = "Take a Guided Tour",
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={() => dispatchTourEvent(TOUR_EVENTS.OPEN_HELP)}
      className={
        className ||
        "inline-flex min-h-12 cursor-pointer items-center gap-2 rounded-2xl border border-berry/25 bg-white px-5 py-3 text-sm font-bold text-berry transition-colors hover:bg-blush"
      }
    >
      <Compass className="size-4" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
