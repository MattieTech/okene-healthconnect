import type { ReactNode } from "react";
import { GlobalMobileTabBar } from "@/components/layout/global-mobile-tab-bar";
import { PageTransition } from "@/components/motion/page-transition";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col pb-[calc(4.5rem+env(safe-area-inset-bottom))] md:pb-0">
      <PageTransition className="flex flex-1 flex-col">{children}</PageTransition>
      <GlobalMobileTabBar />
    </div>
  );
}
