"use client";

import type { ReactNode } from "react";
import { useEffect, useRef, useState } from "react";
import {
  animate,
  motion,
  useInView,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  DURATION,
  EASE_CINEMATIC,
  getDirectionalOffset,
  VIEWPORT_ONCE,
  type RevealDirection,
} from "@/components/motion/motion-config";
import { cn } from "@/lib/utils";

type RevealProps = {
  children: ReactNode;
  className?: string;
  delay?: number;
  y?: number;
  scale?: number;
  direction?: RevealDirection;
  distance?: number;
  blur?: boolean;
};

/**
 * Directional, GPU-accelerated viewport-triggered reveal.
 * Supports bottom, left, right, and depth-scale entrances with optional subtle blur.
 */
export function Reveal({
  children,
  className,
  delay = 0,
  y,
  scale,
  direction = "bottom",
  distance = 22,
  blur = false,
}: RevealProps) {
  const prefersReduced = useReducedMotion();
  const offset = getDirectionalOffset(direction, distance);
  const initialY = y !== undefined ? y : offset.y;
  const initialScale = scale !== undefined ? scale : offset.scale;

  return (
    <motion.div
      initial={
        prefersReduced
          ? { opacity: 1 }
          : {
              opacity: 0,
              x: offset.x,
              y: initialY,
              scale: initialScale,
              ...(blur ? { filter: "blur(5px)" } : {}),
            }
      }
      whileInView={{
        opacity: 1,
        x: 0,
        y: 0,
        scale: 1,
        ...(blur ? { filter: "blur(0px)" } : {}),
      }}
      viewport={VIEWPORT_ONCE}
      transition={{
        duration: DURATION.base,
        delay,
        ease: EASE_CINEMATIC,
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

type StaggerGroupProps = {
  children: ReactNode;
  className?: string;
  stagger?: number;
  delayChildren?: number;
};

export function StaggerGroup({
  children,
  className,
  stagger = 0.065,
  delayChildren = 0.04,
}: StaggerGroupProps) {
  const prefersReduced = useReducedMotion();

  return (
    <motion.div
      initial={prefersReduced ? "visible" : "hidden"}
      whileInView="visible"
      viewport={VIEWPORT_ONCE}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: prefersReduced ? 0 : stagger,
            delayChildren: prefersReduced ? 0 : delayChildren,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function StaggerItem({
  children,
  className,
  y,
  direction = "bottom",
  distance = 18,
}: {
  children: ReactNode;
  className?: string;
  y?: number;
  direction?: RevealDirection;
  distance?: number;
}) {
  const prefersReduced = useReducedMotion();
  const offset = getDirectionalOffset(direction, distance);
  const initialY = y !== undefined ? y : offset.y;

  return (
    <motion.div
      variants={{
        hidden: prefersReduced
          ? { opacity: 1 }
          : { opacity: 0, x: offset.x, y: initialY, scale: offset.scale },
        visible: {
          opacity: 1,
          x: 0,
          y: 0,
          scale: 1,
          transition: {
            duration: DURATION.base,
            ease: EASE_CINEMATIC,
          },
        },
      }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/**
 * Progressive numeric counter for KPI cards and dashboard statistics.
 * Animates once on viewport entry and respects `prefers-reduced-motion`.
 */
export function AnimatedCounter({
  value,
  suffix = "",
  prefix = "",
  className,
}: {
  value: number;
  suffix?: string;
  prefix?: string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState<number>(value);

  useEffect(() => {
    if (!inView || prefersReduced) return;
    const controls = animate(0, value, {
      duration: 0.85,
      ease: EASE_CINEMATIC,
      onUpdate: (latest) => setDisplay(Math.round(latest)),
    });
    return () => controls.stop();
  }, [inView, value, prefersReduced]);

  const shown = prefersReduced || !inView ? value : display;

  return (
    <span ref={ref} className={className}>
      {prefix}
      {shown.toLocaleString()}
      {suffix}
    </span>
  );
}

/**
 * Scroll-linked vertical parallax for selected visual elements.
 * Uses GPU transform only and automatically disables when reduced motion is preferred.
 */
export function ParallaxLayer({
  children,
  className,
  offset = 24,
}: {
  children: ReactNode;
  className?: string;
  offset?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "end start"],
  });
  const y = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [offset, -offset]);

  return (
    <div ref={ref} className={cn("relative", className)}>
      <motion.div style={{ y }}>{children}</motion.div>
    </div>
  );
}

/**
 * Thin, unobtrusive reading/scroll progress indicator fixed at the top of the viewport.
 */
export function ScrollProgressBar({ className }: { className?: string }) {
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  if (prefersReduced) return null;

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className={cn(
        "pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] origin-left bg-gradient-to-r from-accent via-berry to-accent/70",
        className,
      )}
    />
  );
}
