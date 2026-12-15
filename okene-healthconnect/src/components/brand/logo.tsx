import Link from "next/link";
import { cn } from "@/lib/utils";

/** Original mark: a heart outline holding a soft medical cross. */
export function LogoMark({ className, inverse = false }: { className?: string; inverse?: boolean }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={cn("size-9", className)}>
      <rect width="40" height="40" rx="12" fill={inverse ? "#FFFFFF" : "#FDE6EF"} />
      <path
        d="M20 30.5s-9.5-5.6-9.5-12.4c0-3.2 2.4-5.6 5.4-5.6 1.8 0 3.3.9 4.1 2.2.8-1.3 2.3-2.2 4.1-2.2 3 0 5.4 2.4 5.4 5.6 0 6.8-9.5 12.4-9.5 12.4Z"
        fill="none"
        stroke={inverse ? "#D83B79" : "#F06299"}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <path d="M20 17v7M16.5 20.5h7" stroke="#D83B79" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function Logo({ className, inverse = false }: { className?: string; inverse?: boolean }) {
  return (
    <Link
      href="/"
      aria-label="Okene Health Connect (OHC) — Student Project"
      className={cn("inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent", className)}
    >
      <LogoMark inverse={inverse} className="size-8 shrink-0 sm:size-9" />
      <span className="flex flex-col sm:flex-row sm:items-center sm:gap-2">
        <span
          className={cn(
            "text-base leading-none font-extrabold tracking-tight sm:text-lg",
            inverse ? "text-white" : "text-ink",
          )}
        >
          OHC
        </span>
        <span
          aria-hidden="true"
          className={cn("hidden text-xs font-medium sm:inline", inverse ? "text-white/50" : "text-muted/60")}
        >
          |
        </span>
        <span
          className={cn(
            "mt-0.5 inline-flex w-fit items-center rounded px-1.5 py-0.5 text-[9px] leading-none font-bold tracking-wider uppercase sm:mt-0 sm:text-[10px]",
            inverse
              ? "bg-white/15 text-blush"
              : "border border-berry/20 bg-soft text-berry",
          )}
        >
          STUDENT PROJECT
        </span>
      </span>
    </Link>
  );
}
