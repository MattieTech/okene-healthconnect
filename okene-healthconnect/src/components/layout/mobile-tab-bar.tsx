"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { House, LayoutGrid, MapPin, PhoneCall, UserRound, type LucideIcon } from "lucide-react";
import { SPRING_GENTLE } from "@/components/motion/motion-config";
import { routes } from "@/config/site";
import { cn } from "@/lib/utils";

type Tab = { label: string; href: string; icon: LucideIcon; matchPrefixes: string[] };

export type MobileTabBarProps = {
  isAuthenticated?: boolean;
  dashboardHref?: string;
  consultHref?: string;
};

/** Global mobile bottom navigation for phones and small tablets with animated active indicator. */
export function MobileTabBar({
  isAuthenticated = false,
  dashboardHref = routes.login,
  consultHref = routes.communication,
}: MobileTabBarProps) {
  const pathname = usePathname();

  const tabs: Tab[] = [
    { label: "Home", href: routes.home, icon: House, matchPrefixes: ["/"] },
    {
      label: "Services",
      href: isAuthenticated ? routes.education : routes.services,
      icon: LayoutGrid,
      matchPrefixes: ["/education", "/maternal", "/child-health", "/pharmacy", "/laboratory"],
    },
    { label: "Find PHC", href: routes.centres, icon: MapPin, matchPrefixes: ["/centres"] },
    {
      label: "Consult",
      href: consultHref,
      icon: PhoneCall,
      matchPrefixes: ["/telehealth", "/consultations", "/appointments"],
    },
    {
      label: "Profile",
      href: dashboardHref,
      icon: UserRound,
      matchPrefixes: [
        "/login",
        "/register",
        "/staff/login",
        "/patient",
        "/doctor",
        "/nurse",
        "/chw",
        "/pharmacist",
        "/lab",
        "/records",
        "/admin",
        "/super-admin",
        "/supervisor",
        "/staff-accounts",
      ],
    },
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden print:hidden"
    >
      <ul className="mx-auto grid h-[4.25rem] max-w-md grid-cols-5">
        {tabs.map(({ label, href, icon: Icon, matchPrefixes }) => {
          const active =
            href === "/"
              ? pathname === "/"
              : matchPrefixes.some((p) => (p === "/" ? pathname === "/" : pathname.startsWith(p)));
          return (
            <li key={label} className="relative">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors duration-200 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset",
                  active ? "text-berry" : "text-muted hover:text-ink",
                )}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-tab-indicator"
                    transition={SPRING_GENTLE}
                    aria-hidden="true"
                    className="absolute top-0 h-[2.5px] w-8 rounded-full bg-accent"
                  />
                )}
                <Icon
                  className={cn("size-[1.375rem]", active && "fill-blush")}
                  strokeWidth={active ? 2.2 : 1.8}
                  aria-hidden="true"
                />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
