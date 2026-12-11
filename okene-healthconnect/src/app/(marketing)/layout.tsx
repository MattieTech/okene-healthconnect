import type { ReactNode } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { GlobalMobileTabBar } from "@/components/layout/global-mobile-tab-bar";
import { PageTransition } from "@/components/motion/page-transition";
import { ScrollProgressBar } from "@/components/motion/scroll-reveal";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col pb-[calc(4.25rem+env(safe-area-inset-bottom))] md:pb-0">
      <ScrollProgressBar />
      <SiteHeader />
      <main id="main" className="flex flex-1 flex-col">
        <PageTransition className="flex flex-1 flex-col">{children}</PageTransition>
      </main>
      <SiteFooter />
      <GlobalMobileTabBar />
    </div>
  );
}
