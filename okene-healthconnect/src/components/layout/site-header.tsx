import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { DesktopNav } from "@/components/layout/desktop-nav";
import { MobileNav } from "@/components/layout/mobile-nav";
import { routes } from "@/config/site";

/**
 * Mobile/tablet: a floating rounded card that sits over the hero photo.
 * Desktop (lg+): a full-width translucent bar.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 lg:border-b lg:border-line/70 lg:bg-warm/80 lg:px-0 lg:pt-0 lg:backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 rounded-2xl border border-white bg-white/95 pr-2 pl-3 shadow-soft sm:pl-4 lg:h-[4.5rem] lg:rounded-none lg:border-0 lg:bg-transparent lg:px-8 lg:shadow-none">
        {/* No backdrop-filter on this card: it would trap the fixed mobile menu inside it. */}
        <Logo />

        <DesktopNav />

        <div className="hidden items-center gap-2 lg:flex">
          <ButtonLink href={routes.login} variant="ghost" size="sm">
            Login
          </ButtonLink>
          <ButtonLink href={routes.register} size="sm">
            Get Started
          </ButtonLink>
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ButtonLink href={routes.register} size="sm" className="h-9 px-4 text-[0.8125rem] max-[374px]:hidden">
            Get Started
          </ButtonLink>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
