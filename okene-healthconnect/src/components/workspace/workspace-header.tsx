import Link from "next/link";
import { Activity, Baby, BarChart3, BookOpen, CalendarClock, FileText, Home, LayoutDashboard, LogOut, Microscope, Pill, Send, Stethoscope, Syringe, Users, Video, Wifi } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { InactivityGuard } from "@/components/auth/inactivity-guard";
import { routes } from "@/config/site";
import { signOutAction } from "@/lib/auth/actions";
import {
  ANALYTICS_ROLES,
  APPOINTMENT_STAFF_ROLES,
  CHILD_HEALTH_ROLES,
  CLINICAL_CARE_ROLES,
  COMMUNITY_ROLES,
  DISEASE_REGISTER_ROLES,
  getDashboardForRole,
  LAB_ROLES,
  PATIENT_REGISTRY_ROLES,
  PHARMACY_ROLES,
  REFERRAL_ROLES,
  ROLE_LABELS,
  TELEHEALTH_ROLES,
  type UserRole,
} from "@/lib/auth/roles";
import type { UserProfileSummary } from "@/lib/auth/server";
import { cn } from "@/lib/utils";

type NavKey =
  | "dashboard"
  | "patients"
  | "appointments"
  | "consultations"
  | "maternal"
  | "child_health"
  | "pharmacy"
  | "laboratory"
  | "referrals"
  | "community"
  | "education"
  | "offline_sync"
  | "analytics"
  | "telehealth"
  | "disease_management"
  | "patient_records"
  | "patient_appointments";

export function WorkspaceHeader({
  profile,
  activeNav,
}: {
  profile: UserProfileSummary;
  activeNav: NavKey;
}) {
  const canAccessPatientRegistry = (PATIENT_REGISTRY_ROLES as readonly UserRole[]).includes(profile.role);
  const canManageAppointments = (APPOINTMENT_STAFF_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessConsultations = (CLINICAL_CARE_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessChildHealth = (CHILD_HEALTH_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessPharmacy = (PHARMACY_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessLab = (LAB_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessReferrals = (REFERRAL_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessCommunity = (COMMUNITY_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessAnalytics = (ANALYTICS_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessTelehealth = (TELEHEALTH_ROLES as readonly UserRole[]).includes(profile.role);
  const canAccessDiseases = (DISEASE_REGISTER_ROLES as readonly UserRole[]).includes(profile.role);
  const dashboardHref = getDashboardForRole(profile.role);

  return (
    <>
      <InactivityGuard />
      <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur-md print:hidden">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-5 sm:px-8">
          <div className="flex items-center gap-2.5">
            <Logo />
            <span className="hidden rounded-full border border-line bg-soft px-2.5 py-1 text-[0.7rem] font-bold text-berry xl:inline-flex">
              {ROLE_LABELS[profile.role]}
            </span>
          </div>

          <nav aria-label="Workspace navigation" className="flex items-center gap-1">
            <Link
              href={dashboardHref}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                activeNav === "dashboard" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
              )}
            >
              <LayoutDashboard className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Overview</span>
            </Link>

            {canAccessPatientRegistry && (
              <Link
                href={routes.patients}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "patients" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Users className="size-4" aria-hidden="true" />
                <span className="hidden md:inline">Patients</span>
              </Link>
            )}

            {canManageAppointments && (
              <Link
                href={routes.appointments}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "appointments" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <CalendarClock className="size-4" aria-hidden="true" />
                <span className="hidden md:inline">Queue</span>
              </Link>
            )}

            {canAccessConsultations && (
              <>
                <Link
                  href={routes.consultations}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                    activeNav === "consultations" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                  )}
                >
                  <Stethoscope className="size-4" aria-hidden="true" />
                  <span>Consults</span>
                </Link>
                <Link
                  href={routes.maternalCare}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                    activeNav === "maternal" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                  )}
                >
                  <Baby className="size-4" aria-hidden="true" />
                  <span className="hidden lg:inline">Maternal</span>
                </Link>
              </>
            )}

            {canAccessChildHealth && (
              <Link
                href={routes.childHealth}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "child_health" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Syringe className="size-4" aria-hidden="true" />
                <span className="hidden lg:inline">Child &amp; NPI</span>
              </Link>
            )}

            {canAccessPharmacy && (
              <Link
                href={routes.pharmacy}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "pharmacy" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Pill className="size-4" aria-hidden="true" />
                <span>Pharmacy</span>
              </Link>
            )}

            {canAccessLab && (
              <Link
                href={routes.laboratory}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "laboratory" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Microscope className="size-4" aria-hidden="true" />
                <span>Lab</span>
              </Link>
            )}

            {canAccessReferrals && (
              <Link
                href={routes.referrals}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "referrals" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Send className="size-4" aria-hidden="true" />
                <span>Referrals</span>
              </Link>
            )}

            {canAccessCommunity && (
              <Link
                href={routes.community}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "community" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Home className="size-4" aria-hidden="true" />
                <span>Community</span>
              </Link>
            )}

            <Link
              href={routes.education}
              className={cn(
                "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                activeNav === "education" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
              )}
            >
              <BookOpen className="size-4" aria-hidden="true" />
              <span>Education</span>
            </Link>

            {profile.role !== "patient" && (
              <Link
                href={routes.offlineSync}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "offline_sync" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Wifi className="size-4" aria-hidden="true" />
                <span>Offline</span>
              </Link>
            )}

            {canAccessAnalytics && (
              <Link
                href={routes.analytics}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "analytics" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <BarChart3 className="size-4" aria-hidden="true" />
                <span>Analytics</span>
              </Link>
            )}

            {canAccessTelehealth && (
              <Link
                href={routes.telehealth}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "telehealth" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Video className="size-4" aria-hidden="true" />
                <span>Telehealth</span>
              </Link>
            )}

            {canAccessDiseases && (
              <Link
                href={routes.diseaseManagement}
                className={cn(
                  "inline-flex h-9 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition-colors sm:px-3",
                  activeNav === "disease_management"
                    ? "bg-blush text-berry"
                    : "text-muted hover:bg-soft hover:text-berry",
                )}
              >
                <Activity className="size-4" aria-hidden="true" />
                <span className="hidden lg:inline">Diseases</span>
              </Link>
            )}

            {profile.role === "patient" && (
              <>
                <Link
                  href={routes.patientRecords}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors",
                    activeNav === "patient_records" ? "bg-blush text-berry" : "text-muted hover:bg-soft hover:text-berry",
                  )}
                >
                  <FileText className="size-4" aria-hidden="true" />
                  <span>QR Card &amp; EHR</span>
                </Link>
                <Link
                  href={routes.patientAppointments}
                  className={cn(
                    "inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors",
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

            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-3 text-xs font-semibold text-ink transition-colors hover:border-accent/40 hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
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
