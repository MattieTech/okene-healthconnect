import Link from "next/link";
import { CalendarClock, FileText, LayoutDashboard, LogOut, Users } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { InactivityGuard } from "@/components/auth/inactivity-guard";
import { routes } from "@/config/site";
import { signOutAction } from "@/lib/auth/actions";
import {
  APPOINTMENT_STAFF_ROLES,
  getDashboardForRole,
  PATIENT_REGISTRY_ROLES,
  ROLE_LABELS,
  type UserRole,
} from "@/lib/auth/roles";
import type { UserProfileSummary } from "@/lib/auth/server";
import { cn } from "@/lib/utils";

type NavKey = "dashboard" | "patients" | "appointments" | "patient_records" | "patient_appointments";

export function WorkspaceHeader({
  profile,
  activeNav,
}: {
  profile: UserProfileSummary;
  activeNav: NavKey;
}) {
  const canAccessPatientRegistry = (PATIENT_REGISTRY_ROLES as readonly UserRole[]).includes(profile.role);
  const canManageAppointments = (APPOINTMENT_STAFF_ROLES as readonly UserRole[]).includes(profile.role);
  const dashboardHref = getDashboardForRole(profile.role);

  return (
    <>
      <InactivityGuard />
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-5 sm:px-8">
          <div className="flex items-center gap-3">
            <Logo />
            <span className="hidden rounded-full border border-line bg-soft px-3 py-1 text-xs font-bold text-berry lg:inline-flex">
              {ROLE_LABELS[profile.role]}
            </span>
          </div>

          <nav aria-label="Workspace navigation" className="flex items-center gap-1 sm:gap-1.5">
            <Link
              href={dashboardHref}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors sm:h-10 sm:px-3.5 sm:text-sm",
                activeNav === "dashboard"
                  ? "bg-blush text-berry"
                  : "text-muted hover:bg-soft hover:text-berry",
              )}
            >
              <LayoutDashboard className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Overview</span>
            </Link>

            {canAccessPatientRegistry && (
              <Link
                href={routes.patients}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors sm:h-10 sm:px-3.5 sm:text-sm",
                  activeNav === "patients"
                    ? "bg-blush text-berry"
                    : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Users className="size-4" aria-hidden="true" />
                <span>Patients</span>
              </Link>
            )}

            {canManageAppointments && (
              <Link
                href={routes.appointments}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors sm:h-10 sm:px-3.5 sm:text-sm",
                  activeNav === "appointments"
                    ? "bg-blush text-berry"
                    : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <CalendarClock className="size-4" aria-hidden="true" />
                <span>Queue &amp; Bookings</span>
              </Link>
            )}

            {profile.role === "patient" && (
              <>
                <Link
                  href={routes.patientRecords}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors sm:h-10 sm:px-3.5 sm:text-sm",
                    activeNav === "patient_records"
                      ? "bg-blush text-berry"
                      : "text-muted hover:bg-soft hover:text-berry",
                  )}
                >
                  <FileText className="size-4" aria-hidden="true" />
                  <span>QR Card &amp; EHR</span>
                </Link>
                <Link
                  href={routes.patientAppointments}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors sm:h-10 sm:px-3.5 sm:text-sm",
                    activeNav === "patient_appointments"
                      ? "bg-blush text-berry"
                      : "text-muted hover:bg-soft hover:text-berry",
                  )}
                >
                  <CalendarClock className="size-4" aria-hidden="true" />
                  <span>Appointments</span>
                </Link>
              </>
            )}

            <Link
              href={routes.centres}
              className="hidden h-10 items-center rounded-full px-3 text-sm font-medium text-muted transition-colors hover:bg-soft hover:text-berry md:inline-flex"
            >
              PHCs
            </Link>

            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-3 text-xs font-semibold text-ink transition-colors hover:border-accent/40 hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-10 sm:px-4 sm:text-sm"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </nav>
        </div>
      </header>
    </>
  );
}
