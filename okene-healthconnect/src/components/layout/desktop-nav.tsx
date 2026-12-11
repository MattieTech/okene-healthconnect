"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { motion } from "framer-motion";
import { SPRING_GENTLE } from "@/components/motion/motion-config";
import { mainNav } from "@/config/site";
import { cn } from "@/lib/utils";

export function DesktopNav() {
  const pathname = usePathname();
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <nav aria-label="Main" className="hidden lg:block" onMouseLeave={() => setHovered(null)}>
      <ul className="flex items-center gap-1">
        {mainNav.map((item) => {
          const isCurrent = item.href === pathname;
          const showPill = hovered === item.label || (hovered === null && isCurrent);
          return (
            <li key={item.label} className="relative">
              <Link
                href={item.href}
                onMouseEnter={() => setHovered(item.label)}
                className={cn(
                  "relative z-10 inline-flex rounded-full px-4 py-2 text-sm font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                  isCurrent || hovered === item.label ? "text-berry" : "text-ink/80 hover:text-berry",
                )}
              >
                {showPill && (
                  <motion.span
                    layoutId="desktop-nav-pill"
                    transition={SPRING_GENTLE}
                    aria-hidden="true"
                    className="absolute inset-0 -z-10 rounded-full bg-soft"
                  />
                )}
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
