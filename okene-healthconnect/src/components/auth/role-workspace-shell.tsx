import {
  Activity,
  ArrowRight,
  Baby,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  CheckCircle2,
  FlaskConical,
  Home,
  KeyRound,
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
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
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
  const canOpenPatientRegistry = (PATIENT_REGISTRY_ROLES as readonly UserRole[]).includes(profile.role);
  const canManageQueue = (APPOINTMENT_STAFF_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenConsultations = (CLINICAL_CARE_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenChildHealth = (CHILD_HEALTH_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenPharmacy = (PHARMACY_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenLab = (LAB_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenReferrals = (REFERRAL_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenCommunity = (COMMUNITY_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenAnalytics = (ANALYTICS_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenTelehealth = (TELEHEALTH_ROLES as readonly UserRole[]).includes(profile.role);
  const canOpenDiseases = (DISEASE_REGISTER_ROLES as readonly UserRole[]).includes(profile.role);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="dashboard" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        {isSyntheticDemo && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-200/80 bg-amber-50/90 px-4 py-2.5 text-xs text-amber-950"
          >
            <span className="inline-flex items-center gap-2 font-semibold">
              <FlaskConical className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
              SYNTHETIC DEMONSTRATION DATASET ACTIVE
            </span>
            <span className="text-amber-900/85">
              All clinical records shown in this environment are synthetic Okene LGA test fixtures (NDPA 2023 compliant).
            </span>
          </div>
        )}

        <Reveal>
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
                  <ShieldCheck className="size-3.5" aria-hidden="true" />
                  Verified RBAC Role: {ROLE_LABELS[profile.role]}
                </span>
                {overview?.scope_label && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-warm px-3 py-1 text-xs font-semibold text-ink">
                    <Building2 className="size-3.5 text-accent" aria-hidden="true" />
                    {overview.scope_label}
                  </span>
                )}
              </div>

              <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{heading}</h1>
              <p className="mt-2 text-sm leading-relaxed text-muted sm:text-base">
                Signed in{fullName ? ` as ${fullName}` : ""}
                {profile.email ? ` (${profile.email})` : profile.phone ? ` (${profile.phone})` : ""}.{" "}
                {ROLE_RESPONSIBILITIES[profile.role]}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {canOpenPatientRegistry && (
                <ButtonLink href={routes.patients} variant="primary" size="md">
                  <Users /> Open Patient Registry &amp; EHR <ArrowRight />
                </ButtonLink>
              )}
              {canManageQueue && (
                <ButtonLink href={routes.appointments} variant="accent" size="md">
                  <CalendarClock /> Smart Queue &amp; Bookings <ArrowRight />
                </ButtonLink>
              )}
              {canOpenConsultations && (
                <>
                  <ButtonLink href={routes.consultations} variant="secondary" size="md">
                    <Stethoscope /> Consultations &amp; Vitals
                  </ButtonLink>
                  <ButtonLink href={routes.maternalCare} variant="secondary" size="md">
                    <Baby /> Maternal &amp; ANC Care
                  </ButtonLink>
                </>
              )}
              {canOpenChildHealth && (
                <ButtonLink href={routes.childHealth} variant="secondary" size="md">
                  <Syringe /> Child Health &amp; Immunisation
                </ButtonLink>
              )}
              {canOpenPharmacy && (
                <ButtonLink href={routes.pharmacy} variant="secondary" size="md">
                  <Pill /> Pharmacy &amp; Stock
                </ButtonLink>
              )}
              {canOpenLab && (
                <ButtonLink href={routes.laboratory} variant="secondary" size="md">
                  <Microscope /> Laboratory
                </ButtonLink>
              )}
              {canOpenReferrals && (
                <ButtonLink href={routes.referrals} variant="secondary" size="md">
                  <Send /> Referrals
                </ButtonLink>
              )}
              {canOpenCommunity && (
                <ButtonLink href={routes.community} variant="secondary" size="md">
                  <Home /> Community Health
                </ButtonLink>
              )}
              <ButtonLink href={routes.education} variant="secondary" size="md">
                <BookOpen /> Education &amp; Feedback
              </ButtonLink>
              {profile.role !== "patient" && (
                <ButtonLink href={routes.offlineSync} variant="secondary" size="md">
                  <Wifi /> Offline Sync
                </ButtonLink>
              )}
              {canOpenAnalytics && (
                <ButtonLink href={routes.analytics} variant="secondary" size="md">
                  <BarChart3 /> Analytics &amp; AI
                </ButtonLink>
              )}
              {canOpenTelehealth && (
                <ButtonLink href={routes.telehealth} variant="secondary" size="md">
                  <Video /> Telehealth
                </ButtonLink>
              )}
              {canOpenDiseases && (
                <ButtonLink href={routes.diseaseManagement} variant="secondary" size="md">
                  <Activity /> Disease Registers
                </ButtonLink>
              )}
              {profile.role === "patient" && (
                <>
                  <ButtonLink href={routes.patientAppointments} variant="primary" size="md">
                    <CalendarClock /> Book / View Appointments <ArrowRight />
                  </ButtonLink>
                  <ButtonLink href={routes.patientRecords} variant="secondary" size="md">
                    <QrCode /> My Health Record &amp; QR Card
                  </ButtonLink>
                </>
              )}
              {profile.role === "patient" && !profile.onboardingCompleted && (
                <ButtonLink href={routes.patientOnboarding} variant="accent" size="md">
                  <UserCog /> Complete Profile Setup
                </ButtonLink>
              )}
              <ButtonLink href={routes.centres} variant="secondary" size="md">
                Okene PHCs
              </ButtonLink>
            </div>
          </div>

          {overview && overview.metrics.length > 0 && (
            <StaggerGroup className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4" stagger={0.055}>
              {overview.metrics.map((metric) => (
                <StaggerItem
                  key={metric.label}
                  className="rounded-2xl border border-line bg-warm p-5 transition-[transform,border-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-accent/35 hover:shadow-soft"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold tracking-wide text-muted uppercase">{metric.label}</p>
                    <Activity className="size-4 text-accent" aria-hidden="true" />
                  </div>
                  <p className="mt-2.5 text-3xl font-extrabold tracking-tight text-ink">{metric.value}</p>
                  <p className="mt-1 text-xs text-muted">{metric.hint}</p>
                </StaggerItem>
              ))}
            </StaggerGroup>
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
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                  <CheckCircle2 className="size-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-ink">
                    SHA-256 Tamper-Evident Audit Ledger:{" "}
                    <span className={overview.audit_integrity.valid ? "text-emerald-700" : "text-berry"}>
                      {overview.audit_integrity.valid ? "CRYPTOGRAPHICALLY VERIFIED" : "INTEGRITY ALERT"}
                    </span>
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-muted">
                    Verified {overview.audit_integrity.checked_records} append-only audit blocks. Head hash:{" "}
                    <code className="rounded bg-warm px-1.5 py-0.5 font-mono text-[0.7rem] text-ink">
                      {overview.audit_integrity.head_hash?.slice(0, 24)}…
                    </code>
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7">
          <div className="flex items-center gap-2 text-sm font-bold text-ink">
            <KeyRound className="size-4 text-berry" aria-hidden="true" />
            <h2>Active Backend-Enforced Permissions ({profile.permissions.length})</h2>
          </div>
          <ul className="mt-3.5 flex flex-wrap gap-2">
            {profile.permissions.map((perm) => (
              <li
                key={perm}
                className="rounded-full border border-line bg-warm px-3 py-1 font-mono text-xs font-medium text-ink"
              >
                {perm}
              </li>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}

export function WorkspaceLoadingFallback() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-warm px-5">
      <div className="w-full max-w-2xl animate-pulse rounded-3xl border border-line bg-white p-8 shadow-soft">
        <div className="h-5 w-44 rounded-full bg-blush" />
        <div className="mt-4 h-8 w-72 rounded-lg bg-soft" />
        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="h-24 rounded-2xl bg-soft" />
          <div className="h-24 rounded-2xl bg-soft" />
          <div className="h-24 rounded-2xl bg-soft" />
          <div className="h-24 rounded-2xl bg-soft" />
        </div>
      </div>
    </div>
  );
}
