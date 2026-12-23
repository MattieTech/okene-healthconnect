import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Baby,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  FlaskConical,
  Home,
  Microscope,
  Pill,
  QrCode,
  Send,
  ShieldCheck,
  Stethoscope,
  Syringe,
  UserCog,
  Users,
  Video,
  Wifi,
} from "lucide-react";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { ButtonLink } from "@/components/ui/button";
import { AnimatedLoaderRing, AnimatedPulseIcon, AnimatedShieldIcon } from "@/components/motion/animated-icons";
import { AnimatedCounter, Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { Icon3D } from "@/components/motion/icon-3d";
import { routes } from "@/config/site";
import {
  ANALYTICS_ROLES,
  APPOINTMENT_STAFF_ROLES,
  CHILD_HEALTH_ROLES,
  CLINICAL_CARE_ROLES,
  COMMUNITY_ROLES,
  DISEASE_REGISTER_ROLES,
  LAB_ROLES,
  PATIENT_REGISTRY_ROLES,
  PHARMACY_ROLES,
  REFERRAL_ROLES,
  ROLE_LABELS,
  STAFF_MANAGEMENT_ROLES,
  TELEHEALTH_ROLES,
  ROLE_RESPONSIBILITIES,
  type UserRole,
} from "@/lib/auth/roles";
import { fetchWorkspaceOverview, requireRole } from "@/lib/auth/server";

type Props = {
  role: UserRole;
  attemptedPath: string;
  loginRedirect: string;
  heading: string;
};

export async function RoleWorkspaceShell({
  role,
  attemptedPath,
  loginRedirect,
  heading,
}: Props) {
  const [profile, overview] = await Promise.all([
    requireRole([role], { loginRedirect, attemptedPath }),
    fetchWorkspaceOverview(),
  ]);

  const fullName = [profile.firstName, profile.lastName].filter(Boolean).join(" ").trim();
  const isSyntheticDemo = Boolean(overview?.has_synthetic_demo_data || overview?.is_synthetic_demo);
  const hasAnyRole = (list: readonly UserRole[]) => profile.allRoles.some((r) => list.includes(r));
  const canOpenPatientRegistry = hasAnyRole(PATIENT_REGISTRY_ROLES);
  const canManageQueue = hasAnyRole(APPOINTMENT_STAFF_ROLES);
  const canOpenConsultations = hasAnyRole(CLINICAL_CARE_ROLES);
  const canOpenChildHealth = hasAnyRole(CHILD_HEALTH_ROLES);
  const canOpenPharmacy = hasAnyRole(PHARMACY_ROLES);
  const canOpenLab = hasAnyRole(LAB_ROLES);
  const canOpenReferrals = hasAnyRole(REFERRAL_ROLES);
  const canOpenCommunity = hasAnyRole(COMMUNITY_ROLES);
  const canOpenAnalytics = hasAnyRole(ANALYTICS_ROLES);
  const canOpenTelehealth = hasAnyRole(TELEHEALTH_ROLES);
  const canManageStaff = hasAnyRole(STAFF_MANAGEMENT_ROLES);
  const canOpenDiseases = hasAnyRole(DISEASE_REGISTER_ROLES);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="dashboard" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-5 px-5 py-6 sm:px-8 sm:py-7">
        {isSyntheticDemo && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950"
          >
            <span className="inline-flex items-center gap-2 font-semibold">
              <FlaskConical className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
              Practice Sample Records
            </span>
            <span className="text-amber-900/85">
              Sample Okene healthcare records are shown here for training and demonstration.
            </span>
          </div>
        )}

        <Reveal direction="scale" blur>
          <section
            data-tour="staff-welcome-card"
            className="glass-panel-strong rounded-3xl p-5 sm:p-6"
          >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-start gap-4 max-w-2xl">
              <div className="hidden shrink-0 sm:block">
                <Icon3D
                  name={profile.role === "patient" ? "qr-health-card" : "first-aid-stethoscope"}
                  size="sm"
                  interactive={false}
                />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {profile.allRoles.map((r) => (
                    <span
                      key={r}
                      className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3 py-0.5 text-[11px] font-bold text-berry"
                    >
                      <ShieldCheck className="size-3.5" aria-hidden="true" />
                      {ROLE_LABELS[r]}
                    </span>
                  ))}
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-warm px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                    <Building2 className="size-3 text-accent" aria-hidden="true" />
                    {overview?.scope_label || profile.assignmentLabel}
                  </span>
                </div>

                <h1 className="mt-2.5 text-xl font-extrabold tracking-tight text-ink sm:text-2xl">{heading}</h1>
                <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
                  {fullName ? `${fullName} · ` : ""}
                  {ROLE_RESPONSIBILITIES[profile.role]}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
              {canManageStaff && (
                <ButtonLink href={routes.staffAccounts} variant="primary" size="md">
                  <UserCog /> Manage Staff Accounts <ArrowRight />
                </ButtonLink>
              )}
              {canOpenPatientRegistry && (
                <ButtonLink href={routes.patients} variant="primary" size="md">
                  <Users /> Patient Registry <ArrowRight />
                </ButtonLink>
              )}
              {canManageQueue && (
                <ButtonLink href={routes.appointments} variant="accent" size="md">
                  <CalendarClock /> Queue &amp; Bookings
                </ButtonLink>
              )}
              {canOpenAnalytics && (
                <ButtonLink href={routes.analytics} variant="secondary" size="md">
                  <BarChart3 /> Reports &amp; Alerts
                </ButtonLink>
              )}
              {profile.role === "patient" && (
                <>
                  <ButtonLink href={routes.patientAppointments} variant="primary" size="md">
                    <CalendarClock /> Book Appointment <ArrowRight />
                  </ButtonLink>
                  <ButtonLink href={routes.patientRecords} variant="secondary" size="md">
                    <QrCode /> My QR Card
                  </ButtonLink>
                </>
              )}
              {profile.role === "patient" && !profile.onboardingCompleted && (
                <ButtonLink href={routes.patientOnboarding} variant="accent" size="md">
                  <UserCog /> Complete Profile Setup
                </ButtonLink>
              )}
            </div>
          </div>

          {overview && overview.metrics.length > 0 && (
            <div data-tour="staff-metrics-grid" className="mt-5">
              <StaggerGroup className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4" stagger={0.055}>
              {overview.metrics.map((metric) => (
                <StaggerItem key={metric.label}>
                  {metric.href ? (
                    <Link
                      href={metric.href}
                      className="group block rounded-2xl border border-line bg-warm p-4 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-berry/40 hover:shadow-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-berry"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold tracking-wide text-muted uppercase group-hover:text-berry">
                          {metric.label}
                        </p>
                        <AnimatedPulseIcon className="size-4 text-accent" />
                      </div>
                      <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                        {typeof metric.value === "number" ? (
                          <AnimatedCounter value={metric.value} />
                        ) : (
                          metric.value
                        )}
                      </p>
                      <p className="mt-0.5 flex items-center justify-between gap-1 text-[11px] text-muted">
                        <span className="truncate">{metric.hint}</span>
                        <ArrowRight className="size-3 shrink-0 text-berry opacity-0 transition-opacity group-hover:opacity-100" />
                      </p>
                    </Link>
                  ) : (
                    <div className="rounded-2xl border border-line bg-warm p-4">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-[11px] font-semibold tracking-wide text-muted uppercase">{metric.label}</p>
                        <AnimatedPulseIcon className="size-4 text-accent" />
                      </div>
                      <p className="mt-1.5 text-2xl font-extrabold tracking-tight text-ink tabular-nums">
                        {typeof metric.value === "number" ? (
                          <AnimatedCounter value={metric.value} />
                        ) : (
                          metric.value
                        )}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-muted">{metric.hint}</p>
                    </div>
                  )}
                </StaggerItem>
              ))}
            </StaggerGroup>
            </div>
          )}
        </section>
        </Reveal>

        {profile.role === "patient" && overview?.patient_card && (
          <Reveal delay={0.06}>
          <section
            aria-labelledby="digital-card-heading"
            className="grid grid-cols-1 gap-6 rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-8 lg:grid-cols-12"
          >
            <div className="lg:col-span-8">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1 text-xs font-bold text-berry">
                <QrCode className="size-3.5" aria-hidden="true" />
                Digital Patient Identification Summary
              </span>
              <h2 id="digital-card-heading" className="mt-3 text-xl font-bold text-ink">
                {overview.patient_card.full_name}
              </h2>
              <p className="mt-1 font-mono text-base font-bold text-berry">
                {overview.patient_card.patient_number}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <div className="rounded-xl bg-warm p-3">
                  <dt className="text-xs text-muted">Ward / Area</dt>
                  <dd className="mt-1 font-semibold text-ink">{overview.patient_card.ward || "Okene"}</dd>
                </div>
                <div className="rounded-xl bg-warm p-3">
                  <dt className="text-xs text-muted">Blood Group</dt>
                  <dd className="mt-1 font-semibold text-ink">{overview.patient_card.blood_group || "Pending Lab"}</dd>
                </div>
                <div className="rounded-xl bg-warm p-3">
                  <dt className="text-xs text-muted">Genotype</dt>
                  <dd className="mt-1 font-semibold text-ink">{overview.patient_card.genotype || "Pending Lab"}</dd>
                </div>
                <div className="rounded-xl bg-warm p-3">
                  <dt className="text-xs text-muted">Language</dt>
                  <dd className="mt-1 font-semibold text-ink uppercase">
                    {overview.patient_card.preferred_language === "ebira" ? "Ebira / EN" : "English"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border border-line bg-soft p-5 lg:col-span-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-bold text-berry uppercase">Printable QR Health Card</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Open your full longitudinal health record to view or print your scannable QR card and dependent child
                    records.
                  </p>
                </div>
                <Icon3D name="qr-health-card" size="sm" interactive={false} />
              </div>
              <ButtonLink href={routes.patientRecords} variant="accent" size="md" className="mt-5 w-full">
                View &amp; Print QR Card <ArrowRight />
              </ButtonLink>
            </div>
          </section>
          </Reveal>
        )}

        {overview?.audit_integrity && (
          <Reveal direction="left">
          <Link
            href={routes.auditLogs}
            data-tour="staff-audit-banner"
            className="group block rounded-3xl border border-line bg-white p-6 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40 sm:p-7"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <AnimatedShieldIcon className="size-5" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-ink group-hover:text-berry">
                    Security &amp; Activity Audit Log:{" "}
                    <span className={overview.audit_integrity.valid ? "text-emerald-700" : "text-berry"}>
                      {overview.audit_integrity.valid ? "Verified & Intact" : "Review Required"}
                    </span>
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    {overview.audit_integrity.checked_records} staff and clinical activity records verified with no
                    unauthorised edits.
                  </p>
                </div>
              </div>
              <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-soft px-4 py-2 text-xs font-bold text-berry transition-colors group-hover:bg-berry group-hover:text-white">
                <span>View Full Audit Trail</span>
                <ArrowRight className="size-3.5" aria-hidden="true" />
              </span>
            </div>
          </Link>
          </Reveal>
        )}

        <section className="space-y-4">
          <Reveal direction="bottom">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold tracking-tight text-ink">Care &amp; Operations Directory</h2>
                <p className="text-xs text-muted">Quick access to clinical services and facility tools for your role.</p>
              </div>
            </div>
          </Reveal>

          <StaggerGroup data-tour="staff-directory-grid" className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3" stagger={0.045}>
            {[
              {
                show: canManageStaff,
                href: routes.staffAccounts,
                title: "Manage Staff Accounts",
                desc: "Create and manage doctors, nurses, CHWs, pharmacists, lab, and records staff.",
                icon: UserCog,
              },
              {
                show: canOpenPatientRegistry,
                href: routes.patients,
                title: "Patient Registry & Records",
                desc: "Search patients, register walk-ins, and issue QR health cards.",
                icon: Users,
              },
              {
                show: canManageQueue,
                href: routes.appointments,
                title: "Appointments & Waiting Queue",
                desc: "Manage clinic bookings, check-ins, and priority triage.",
                icon: CalendarClock,
              },
              {
                show: canOpenConsultations,
                href: routes.consultations,
                title: "Consultations & Vitals",
                desc: "Capture vital signs, clinical notes, diagnoses, and prescriptions.",
                icon: Stethoscope,
              },
              {
                show: canOpenConsultations,
                href: routes.maternalCare,
                title: "Maternal & Antenatal Care",
                desc: "Track pregnancy visits, risk alerts, postnatal care, and family planning.",
                icon: Baby,
              },
              {
                show: canOpenChildHealth,
                href: routes.childHealth,
                title: "Child Health & Immunisation",
                desc: "Monitor child growth, vaccination schedules, and overdue follow-ups.",
                icon: Syringe,
              },
              {
                show: canOpenPharmacy,
                href: routes.pharmacy,
                title: "Pharmacy & Medicine Stock",
                desc: "Dispense prescriptions by earliest expiry and track stock levels.",
                icon: Pill,
              },
              {
                show: canOpenLab,
                href: routes.laboratory,
                title: "Laboratory Investigations",
                desc: "Order diagnostic tests, track samples, and review abnormal alerts.",
                icon: Microscope,
              },
              {
                show: canOpenReferrals,
                href: routes.referrals,
                title: "Hospital Referrals",
                desc: "Issue referral slips to Reference Hospital, Okene and log outcomes.",
                icon: Send,
              },
              {
                show: canOpenDiseases,
                href: routes.diseaseManagement,
                title: "Infectious & Chronic Care",
                desc: "Track Malaria, TB, Hypertension, and Diabetes follow-up trends.",
                icon: Activity,
              },
              {
                show: canOpenCommunity,
                href: routes.community,
                title: "Community Health & Outreach",
                desc: "Register households, log CHW home visits, and schedule screenings.",
                icon: Home,
              },
              {
                show: canOpenTelehealth,
                href: routes.telehealth,
                title: "Telehealth & Remote Advice",
                desc: "Message patients and provide remote follow-up consultations.",
                icon: Video,
              },
              {
                show: true,
                href: routes.education,
                title: "Health Education & Feedback",
                desc: "Browse English/Ebira health guides, reminders, and clinic ratings.",
                icon: BookOpen,
              },
              {
                show: profile.role !== "patient",
                href: routes.offlineSync,
                title: "Offline Field Sync",
                desc: "Record community visits offline and manage clinic device access.",
                icon: Wifi,
              },
              {
                show: canOpenAnalytics,
                href: routes.analytics,
                title: "Analytics, Alerts & Reports",
                desc: "Review clinic wait times, preventive alerts, and NHMIS exports.",
                icon: BarChart3,
              },
              {
                show: true,
                href: routes.centres,
                title: "Okene Healthcare Centres",
                desc: "View participating Okene PHCs, wards, hours, and services.",
                icon: Building2,
              },
            ]
              .filter((item) => item.show)
              .map((item, idx) => {
                const Icon = item.icon;
                const dir = idx % 3 === 0 ? "left" : idx % 3 === 2 ? "right" : "bottom";
                return (
                  <StaggerItem key={item.href} direction={dir}>
                  <Link
                    href={item.href}
                    data-tour={`dir-card-${item.href}`}
                    className="group flex h-full items-start gap-3 rounded-2xl border border-line bg-white p-4 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-berry/35 hover:shadow-soft"
                  >
                    <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-blush text-berry transition-colors group-hover:bg-berry group-hover:text-white">
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-bold text-ink group-hover:text-berry">{item.title}</h3>
                        <ArrowRight
                          className="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-berry"
                          aria-hidden="true"
                        />
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-muted">{item.desc}</p>
                    </div>
                  </Link>
                  </StaggerItem>
                );
              })}
          </StaggerGroup>
        </section>
      </main>
    </div>
  );
}

export function WorkspaceLoadingFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-warm px-5">
      <div className="glass-panel-strong w-full max-w-2xl rounded-3xl p-8 shadow-soft">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-9 items-center justify-center rounded-full bg-blush text-berry">
            <AnimatedLoaderRing className="size-4" />
          </span>
          <div className="space-y-1.5">
            <div className="h-4 w-44 animate-pulse rounded-full bg-blush" />
            <div className="h-3 w-28 animate-pulse rounded-full bg-soft" />
          </div>
        </div>
        <div className="mt-6 h-8 w-72 animate-pulse rounded-xl bg-soft" />
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="h-24 animate-pulse rounded-2xl bg-soft" />
          <div className="h-24 animate-pulse rounded-2xl bg-soft" />
          <div className="h-24 animate-pulse rounded-2xl bg-soft" />
          <div className="h-24 animate-pulse rounded-2xl bg-soft" />
        </div>
      </div>
    </div>
  );
}
