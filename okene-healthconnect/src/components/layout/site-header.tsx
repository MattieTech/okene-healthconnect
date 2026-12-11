import { Suspense } from "react";
import Link from "next/link";
import { LayoutDashboard, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { ButtonLink } from "@/components/ui/button";
import { DesktopNav } from "@/components/layout/desktop-nav";
import { MobileNav } from "@/components/layout/mobile-nav";
import { routes } from "@/config/site";
import { signOutAction } from "@/lib/auth/actions";
import { getDashboardForRole } from "@/lib/auth/roles";
import { getCurrentAuthenticatedProfile } from "@/lib/auth/server";

function GuestActions() {
  return (
    <>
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
    </>
  );
}

async function AuthenticatedHeaderActions() {
  const profile = await getCurrentAuthenticatedProfile();
  if (!profile) {
    return <GuestActions />;
  }

  const fullName = `${profile.firstName} ${profile.lastName}`.trim() || profile.email || "Account";
  const initials =
    `${profile.firstName?.charAt(0) ?? ""}${profile.lastName?.charAt(0) ?? ""}`.toUpperCase() || "OH";
  const dashboardHref = getDashboardForRole(profile.role);

  return (
    <>
      <div className="hidden items-center gap-2.5 lg:flex">
        <Link
          href={dashboardHref}
          className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-warm py-1 pr-3.5 pl-1.5 text-xs font-semibold text-ink transition-colors duration-200 hover:border-berry/35 hover:bg-blush/50 hover:text-berry"
        >
          <span className="inline-flex size-6 items-center justify-center rounded-full bg-blush text-[11px] font-extrabold text-berry">
            {initials}
          </span>
          <span className="max-w-32 truncate">{fullName}</span>
        </Link>
        <ButtonLink href={dashboardHref} size="sm">
          <LayoutDashboard className="size-3.5" /> Dashboard
        </ButtonLink>
        <form action={signOutAction}>
          <button
            type="submit"
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink transition-colors duration-200 hover:bg-soft hover:text-berry"
          >
            <LogOut className="size-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </form>
      </div>

      <div className="flex items-center gap-2 lg:hidden">
        <ButtonLink href={dashboardHref} size="sm" className="h-9 px-3.5 text-[0.8125rem] max-[374px]:hidden">
          Dashboard
        </ButtonLink>
        <MobileNav isAuthenticated dashboardHref={dashboardHref} userName={fullName} />
      </div>
    </>
  );
}

/**
 * Mobile/tablet: a floating rounded card that sits over the hero photo.
 * Desktop (lg+): a full-width translucent bar.
 * Preserves authenticated user state across all public and marketing pages.
 */
export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 px-3 pt-3 sm:px-5 lg:border-b lg:border-line/70 lg:bg-warm/85 lg:px-0 lg:pt-0 lg:backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 rounded-2xl border border-white bg-white/95 pr-2 pl-3 shadow-soft sm:pl-4 lg:h-[4.5rem] lg:rounded-none lg:border-0 lg:bg-transparent lg:px-8 lg:shadow-none">
        <Logo />

        <DesktopNav />

        <Suspense fallback={<GuestActions />}>
          <AuthenticatedHeaderActions />
        </Suspense>
      </div>
    </header>
  );
}
