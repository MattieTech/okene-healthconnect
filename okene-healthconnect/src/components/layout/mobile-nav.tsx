"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, LogOut } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { DURATION, EASE_CALM, SPRING_GENTLE } from "@/components/motion/motion-config";
import { mainNav, routes } from "@/config/site";
import { signOutAction } from "@/lib/auth/actions";

type MobileNavProps = {
  isAuthenticated?: boolean;
  dashboardHref?: string;
  userName?: string;
};

export function MobileNav({ isAuthenticated = false, dashboardHref = routes.login, userName }: MobileNavProps) {
  const [open, setOpen] = useState(false);
  const panelId = useId();
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth >= 1024 && setOpen(false);
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
      document.body.style.overflow = "";
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <div className="lg:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen((v) => !v)}
        className="inline-flex size-11 cursor-pointer items-center justify-center rounded-full text-ink transition-colors duration-200 hover:bg-soft hover:text-berry active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className="relative flex size-5 flex-col items-center justify-center" aria-hidden="true">
          <motion.span
            className="absolute h-[2px] w-4.5 rounded-full bg-current"
            animate={open ? { rotate: 45, y: 0 } : { rotate: 0, y: -5 }}
            transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
          />
          <motion.span
            className="absolute h-[2px] w-4.5 rounded-full bg-current"
            animate={open ? { opacity: 0, scaleX: 0.35 } : { opacity: 1, scaleX: 1 }}
            transition={prefersReduced ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_CALM }}
          />
          <motion.span
            className="absolute h-[2px] w-4.5 rounded-full bg-current"
            animate={open ? { rotate: -45, y: 0 } : { rotate: 0, y: 5 }}
            transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
          />
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              aria-hidden="true"
              onClick={close}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReduced ? 0 : 0.28, ease: EASE_CALM }}
              className="fixed inset-x-0 top-0 bottom-0 -z-10 bg-ink/25 backdrop-blur-[2px]"
            />

            <motion.div
              id={panelId}
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: -12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -10, scale: 0.98 }}
              transition={{ duration: prefersReduced ? 0 : 0.32, ease: EASE_CALM }}
              className="fixed inset-x-3 top-[5.25rem] rounded-2xl border border-line bg-white px-5 pt-2 pb-5 shadow-lift sm:inset-x-5"
            >
              {isAuthenticated && userName && (
                <div className="mb-2 flex items-center justify-between border-b border-line/70 py-2.5 text-xs">
                  <span className="font-semibold text-muted">Signed in as</span>
                  <span className="font-bold text-berry">{userName}</span>
                </div>
              )}

              <nav aria-label="Mobile">
                <ul className="flex flex-col">
                  {mainNav.map((item, idx) => (
                    <motion.li
                      key={item.label}
                      initial={prefersReduced ? false : { opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{
                        duration: prefersReduced ? 0 : 0.28,
                        delay: prefersReduced ? 0 : 0.05 + idx * 0.04,
                        ease: EASE_CALM,
                      }}
                    >
                      <Link
                        href={item.href}
                        onClick={close}
                        className="flex min-h-12 items-center justify-between border-b border-line/70 text-base font-medium text-ink transition-colors duration-200 hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <span>{item.label}</span>
                        <span aria-hidden="true" className="text-xs text-muted/60">
                          →
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              {isAuthenticated ? (
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <ButtonLink href={dashboardHref} size="lg" onClick={close}>
                    <LayoutDashboard className="size-4" /> Dashboard
                  </ButtonLink>
                  <form action={signOutAction} className="w-full">
                    <button
                      type="submit"
                      className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-warm text-sm font-semibold text-ink hover:bg-soft hover:text-berry"
                    >
                      <LogOut className="size-4" /> Sign out
                    </button>
                  </form>
                </div>
              ) : (
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <ButtonLink href={routes.login} variant="secondary" size="lg" onClick={close}>
                    Login
                  </ButtonLink>
                  <ButtonLink href={routes.register} size="lg" onClick={close}>
                    Get Started
                  </ButtonLink>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
