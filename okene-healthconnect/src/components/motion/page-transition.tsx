"use client";

import { Suspense, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { EASE_CINEMATIC } from "@/components/motion/motion-config";

function PageTransitionInner({ children, className }: { children: ReactNode; className?: string }) {
  const pathname = usePathname();
  const prefersReduced = useReducedMotion();

  if (prefersReduced) {
    return <div className={className}>{children}</div>;
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 12, scale: 0.992, filter: "blur(4px)" }}
        animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
        exit={{ opacity: 0, y: -8, scale: 0.996, filter: "blur(2px)" }}
        transition={{ duration: 0.38, ease: EASE_CINEMATIC }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Application-wide cinematic route transition wrapper.
 * Combines directional transform, subtle scale depth, and soft blur reveal
 * without delaying clinical or booking workflows.
 */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Suspense fallback={<div className={className}>{children}</div>}>
      <PageTransitionInner className={className}>{children}</PageTransitionInner>
    </Suspense>
  );
}
