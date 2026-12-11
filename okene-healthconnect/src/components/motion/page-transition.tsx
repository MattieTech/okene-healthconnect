"use client";

import { Suspense, type ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { usePathname } from "next/navigation";
import { DURATION, EASE_CALM } from "@/components/motion/motion-config";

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
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: DURATION.fast + 0.04, ease: EASE_CALM }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
}

/**
 * Consistent, lightweight route transition wrapper.
 * Fast enough (220ms) that clinical and booking workflows are never delayed,
 * and wrapped in Suspense so Next.js 16 Cache Components prerendering never blocks.
 */
export function PageTransition({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <Suspense fallback={<div className={className}>{children}</div>}>
      <PageTransitionInner className={className}>{children}</PageTransitionInner>
    </Suspense>
  );
}
