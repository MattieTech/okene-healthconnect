"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, LogOut } from "lucide-react";
import { FuturisticHamburger } from "@/components/layout/hamburger-button";
import { ButtonLink } from "@/components/ui/button";
import { EASE_CINEMATIC } from "@/components/motion/motion-config";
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
      <FuturisticHamburger
        open={open}
        onClick={() => setOpen((v) => !v)}
        controlsId={panelId}
        label={open ? "Close menu" : "Open menu"}
      />

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              aria-hidden="true"
              onClick={close}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReduced ? 0 : 0.38, ease: EASE_CINEMATIC }}
              className="fixed inset-0 -z-10 bg-ink/30 backdrop-blur-md"
            />

            <motion.div
              id={panelId}
              initial={
                prefersReduced
                  ? { opacity: 1 }
                  : { opacity: 0, y: -16, scale: 0.96, filter: "blur(6px)" }
              }
              animate={{ opacity: 1, y: 0, scale: 1, filter: "blur(0px)" }}
              exit={
                prefersReduced
                  ? { opacity: 0 }
                  : { opacity: 0, y: -12, scale: 0.97, filter: "blur(4px)" }
              }
              transition={{ duration: prefersReduced ? 0 : 0.45, ease: EASE_CINEMATIC }}
              className="glass-panel-strong fixed inset-x-3 top-[5.25rem] rounded-3xl px-5 pt-2 pb-5 shadow-lift sm:inset-x-5"
            >
              {isAuthenticated && userName && (
                <motion.div
                  initial={prefersReduced ? false : { opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: prefersReduced ? 0 : 0.3, delay: 0.08, ease: EASE_CINEMATIC }}
                  className="mb-2 flex items-center justify-between border-b border-line/70 py-2.5 text-xs"
                >
                  <span className="font-semibold text-muted">Signed in as</span>
                  <span className="font-bold text-berry">{userName}</span>
                </motion.div>
              )}

              <nav aria-label="Mobile">
                <ul className="flex flex-col">
                  {mainNav.map((item, idx) => (
                    <motion.li
                      key={item.label}
                      initial={prefersReduced ? false : { opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                      transition={{
                        duration: prefersReduced ? 0 : 0.38,
                        delay: prefersReduced ? 0 : 0.08 + idx * 0.065,
                        ease: EASE_CINEMATIC,
                      }}
                    >
                      <Link
                        href={item.href}
                        onClick={close}
                        className="group flex min-h-12 items-center justify-between border-b border-line/70 text-base font-medium text-ink transition-colors duration-200 hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                      >
                        <span className="transition-transform duration-200 group-hover:translate-x-1">
                          {item.label}
                        </span>
                        <span
                          aria-hidden="true"
                          className="text-xs text-muted/60 transition-transform duration-200 group-hover:translate-x-1 group-hover:text-berry"
                        >
                          →
                        </span>
                      </Link>
                    </motion.li>
                  ))}
                </ul>
              </nav>

              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: prefersReduced ? 0 : 0.4,
                  delay: prefersReduced ? 0 : 0.32,
                  ease: EASE_CINEMATIC,
                }}
              >
                {isAuthenticated ? (
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <ButtonLink href={dashboardHref} size="lg" onClick={close}>
                      <LayoutDashboard className="size-4" /> Dashboard
                    </ButtonLink>
                    <form action={signOutAction} className="w-full">
                      <button
                        type="submit"
                        className="inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full border border-line bg-warm text-sm font-semibold text-ink transition-colors hover:bg-soft hover:text-berry"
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
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}
