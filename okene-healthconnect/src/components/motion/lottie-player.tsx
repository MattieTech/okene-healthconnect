"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import { useReducedMotion } from "framer-motion";
import { cn } from "@/lib/utils";

type LottiePlayerProps = {
  /** Local path to a Lottie JSON file under /public (e.g. "/animations/heartbeat.json"). */
  src?: string;
  /** Inline Lottie JSON object if already imported. */
  animationData?: object;
  loop?: boolean;
  autoplay?: boolean;
  className?: string;
  ariaLabel?: string;
  /** Optional fallback rendered when no local Lottie JSON is supplied or before load. */
  fallback?: ReactNode;
};

/**
 * Lazy-loaded, viewport-aware Lottie player powered by `lottie-web`.
 * - Dynamically imports `lottie-web` only when needed.
 * - Pauses playback when scrolled off-screen to preserve mobile battery & CPU.
 * - Respects `prefers-reduced-motion` by freezing on the first frame.
 */
export function LottiePlayer({
  src,
  animationData,
  loop = true,
  autoplay = true,
  className,
  ariaLabel,
  fallback,
}: LottiePlayerProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!src && !animationData) return;

    let cancelled = false;
    let anim: import("lottie-web").AnimationItem | null = null;
    let observer: IntersectionObserver | null = null;

    async function mount() {
      try {
        const lottie = (await import("lottie-web")).default;
        let data = animationData;

        if (!data && src) {
          const res = await fetch(src);
          if (!res.ok) throw new Error(`Lottie asset not found: ${src}`);
          data = (await res.json()) as object;
        }

        if (cancelled || !containerRef.current || !data) return;

        anim = lottie.loadAnimation({
          container: containerRef.current,
          renderer: "svg",
          loop: prefersReduced ? false : loop,
          autoplay: prefersReduced ? false : autoplay,
          animationData: data,
        });

        if (prefersReduced) {
          anim.goToAndStop(0, true);
        } else if (typeof IntersectionObserver !== "undefined" && containerRef.current) {
          observer = new IntersectionObserver(
            ([entry]) => {
              if (!anim) return;
              if (entry?.isIntersecting) {
                if (autoplay) anim.play();
              } else {
                anim.pause();
              }
            },
            { threshold: 0.1 },
          );
          observer.observe(containerRef.current);
        }
      } catch {
        if (!cancelled) setFailed(true);
      }
    }

    void mount();

    return () => {
      cancelled = true;
      observer?.disconnect();
      anim?.destroy();
    };
  }, [src, animationData, loop, autoplay, prefersReduced]);

  if ((!src && !animationData) || failed) {
    return fallback ? <>{fallback}</> : null;
  }

  return (
    <div
      ref={containerRef}
      role={ariaLabel ? "img" : undefined}
      aria-label={ariaLabel}
      aria-hidden={ariaLabel ? undefined : true}
      className={cn("inline-flex items-center justify-center", className)}
    />
  );
}
