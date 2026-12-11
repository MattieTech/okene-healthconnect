import { Suspense } from "react";
import { MobileTabBar } from "@/components/layout/mobile-tab-bar";
import { routes } from "@/config/site";
import { getDashboardForRole, TELEHEALTH_ROLES, type UserRole } from "@/lib/auth/roles";
import { getCurrentAuthenticatedProfile } from "@/lib/auth/server";

async function AuthenticatedMobileTabBar() {
  const profile = await getCurrentAuthenticatedProfile();
  if (!profile) {
    return <MobileTabBar isAuthenticated={false} />;
  }

  const canTelehealth = (TELEHEALTH_ROLES as readonly UserRole[]).includes(profile.role);
  const consultHref = canTelehealth
    ? routes.telehealth
    : profile.role === "patient"
      ? routes.patientAppointments
      : routes.appointments;

  return (
    <MobileTabBar
      isAuthenticated
      dashboardHref={getDashboardForRole(profile.role)}
      consultHref={consultHref}
    />
  );
}

export function GlobalMobileTabBar() {
  return (
    <Suspense
      fallback={
        <div
          aria-hidden="true"
          className="fixed inset-x-0 bottom-0 z-40 h-[4.25rem] border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] md:hidden print:hidden"
        />
      }
    >
      <AuthenticatedMobileTabBar />
    </Suspense>
  );
}
