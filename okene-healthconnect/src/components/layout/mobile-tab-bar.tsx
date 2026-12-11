"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { House, LayoutGrid, MapPin, PhoneCall, UserRound, type LucideIcon } from "lucide-react";
import { SPRING_GENTLE } from "@/components/motion/motion-config";
import { routes } from "@/config/site";
import { cn } from "@/lib/utils";

type Tab = { label: string; href: string; icon: LucideIcon; match: string[] };

const tabs: Tab[] = [
  { label: "Home", href: routes.home, icon: House, match: ["/"] },
  { label: "Services", href: routes.services, icon: LayoutGrid, match: [] },
  { label: "Find PHC", href: routes.findPhc, icon: MapPin, match: ["/centres"] },
  { label: "Consult", href: routes.communication, icon: PhoneCall, match: [] },
  { label: "Profile", href: routes.login, icon: UserRound, match: ["/login", "/register", "/register/patient"] },
];

/** App-style bottom navigation for phones and small tablets with animated active indicator. */
export function MobileTabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Quick navigation"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden"
    >
      <ul className="mx-auto grid h-[4.25rem] max-w-md grid-cols-5">
        {tabs.map(({ label, href, icon: Icon, match }) => {
          const active = match.includes(pathname);
          return (
            <li key={label} className="relative">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "relative flex h-full flex-col items-center justify-center gap-1 text-[0.6875rem] font-medium transition-colors active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset",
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
                <Icon className={cn("size-[1.375rem]", active && "fill-blush")} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
