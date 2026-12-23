import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarPlus,
  Clock,
  Droplets,
  FileHeart,
  HeartPulse,
  HelpCircle,
  MapPin,
  MessageCircleHeart,
  Mic,
  Phone,
  PhoneCall,
  Scale,
  Thermometer,
  UserCog,
} from "lucide-react";
import { AnimatedPulseIcon } from "@/components/motion/animated-icons";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { TourTriggerButton } from "@/components/tour/tour-trigger-button";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes, siteConfig } from "@/config/site";
import type { AppointmentItem } from "@/lib/appointments/types";
import type { UserProfileSummary, WorkspaceOverviewData } from "@/lib/auth/server";
import type { PatientEhrRecord } from "@/lib/patients/types";

type PatientSimpleDashboardProps = {
  profile: UserProfileSummary;
  overview: WorkspaceOverviewData | null;
  appointments: AppointmentItem[];
  patientRecord?: PatientEhrRecord | null;
};

function formatFriendlyDate(isoDate: string): string {
  try {
    return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-NG", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  } catch {
    return isoDate;
  }
}

function formatFriendlyStatus(status: string): { label: string; badgeClass: string } {
  switch (status) {
    case "scheduled":
      return { label: "Confirmed", badgeClass: "bg-emerald-50 text-emerald-800 border-emerald-200" };
    case "checked_in":
      return { label: "Checked In", badgeClass: "bg-sky-50 text-sky-800 border-sky-200" };
    case "triaged":
      return { label: "Waiting for Doctor", badgeClass: "bg-amber-50 text-amber-800 border-amber-200" };
    case "in_consultation":
      return { label: "With Doctor / Nurse", badgeClass: "bg-blush text-berry border-berry/25" };
    default:
      return { label: status.replaceAll("_", " "), badgeClass: "bg-warm text-ink border-line" };
  }
}

export function PatientSimpleDashboard({
  profile,
  overview,
  appointments,
  patientRecord = null,
}: PatientSimpleDashboardProps) {
  const firstName = profile.firstName?.trim() || "Friend";

  const activeUpcoming = [...appointments]
    .filter((a) => ["scheduled", "checked_in", "triaged", "in_consultation"].includes(a.status))
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];

  // Genuine recorded vitals & alerts from the patient's EHR (never fabricated)
  const latestVisit = patientRecord?.clinical_summary?.visits?.[0] ?? null;
  const latestVitals = latestVisit?.vital_signs?.[0] ?? null;
  const activeAlerts = (patientRecord?.clinical_summary?.preventive_alerts ?? []).filter(
    (a) => a.status !== "resolved" && a.status !== "dismissed",
  );

  const primaryFacility = patientRecord?.primary_facility ?? null;
  const healthCentrePhone = primaryFacility?.phone?.trim() || siteConfig.contact.phone;
  const emergencyPhone = siteConfig.contact.emergencyPhone;

  const vitalCards = latestVitals
    ? [
        {
          label: "Blood Pressure",
          value:
            latestVitals.systolic_bp != null && latestVitals.diastolic_bp != null
              ? `${latestVitals.systolic_bp}/${latestVitals.diastolic_bp} mmHg`
              : null,
          icon: Activity,
          iconClass: "text-emerald-600",
        },
        {
          label: "Heart Rate",
          value: latestVitals.pulse_bpm != null ? `${latestVitals.pulse_bpm} bpm` : null,
          icon: HeartPulse,
          iconClass: "text-rose-600",
        },
        {
          label: "Body Temperature",
          value: latestVitals.temperature_c != null ? `${latestVitals.temperature_c} °C` : null,
          icon: Thermometer,
          iconClass: "text-sky-600",
        },
        {
          label: "Weight",
          value: latestVitals.weight_kg != null ? `${latestVitals.weight_kg} kg` : null,
          icon: Scale,
          iconClass: "text-purple-600",
        },
        {
          label: "Blood Sugar",
          value:
            latestVitals.blood_glucose_mmol != null ? `${latestVitals.blood_glucose_mmol} mmol/L` : null,
          icon: Droplets,
          iconClass: "text-amber-600",
        },
      ]
    : [];

  const mainActions = [
    {
      tourId: "patient-action-book",
      title: "Book Appointment",
      description: "Speak with your voice or fill a short form to book a clinic visit.",
      href: routes.patientAppointments,
      icon: CalendarPlus,
      accent: "bg-berry text-white",
    },
    {
      tourId: "patient-action-appointments",
      title: "My Appointments",
      description: "Check your upcoming visit date, status, or change a booking.",
      href: `${routes.patientAppointments}#my-appointments`,
      icon: CalendarCheck,
      accent: "bg-blush text-berry",
    },
    {
      tourId: "patient-action-telehealth",
      title: "Talk to a Nurse or Doctor",
      description: "Send a message, voice note, or call a healthcare worker.",
      href: routes.telehealth,
      icon: MessageCircleHeart,
      accent: "bg-blush text-berry",
    },
    {
      tourId: "patient-action-records",
      title: "My Health Records & QR Card",
      description: "View your past visits, medicines, and Digital Patient Card.",
      href: routes.patientRecords,
      icon: FileHeart,
      accent: "bg-blush text-berry",
    },
  ];

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="dashboard" />

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-5 px-4 py-5 sm:px-8 sm:py-7">
        {/* 1. Patient Greeting & Basic Information */}
        <Reveal direction="scale" blur>
          <section
            data-tour="patient-welcome-card"
            className="glass-panel-strong rounded-3xl p-5 sm:p-7"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  Hello, {firstName}
                </h1>
                <p className="mt-1.5 text-base text-muted sm:text-lg">
                  Welcome to {siteConfig.name} ({siteConfig.shortName}). How can we help you today?
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  {(overview?.patient_card?.patient_number || patientRecord?.patient_number) && (
                    <span className="inline-flex items-center gap-2 rounded-full bg-soft px-3.5 py-1.5 text-xs font-bold text-berry sm:text-sm">
                      Health ID:{" "}
                      <span className="font-mono">
                        {overview?.patient_card?.patient_number || patientRecord?.patient_number}
                      </span>
                    </span>
                  )}
                  {primaryFacility?.name && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-warm px-3.5 py-1.5 text-xs font-semibold text-ink sm:text-sm">
                      <MapPin className="size-3.5 text-berry" aria-hidden="true" />
                      {primaryFacility.name}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {!profile.onboardingCompleted && (
                  <Link
                    href={routes.patientOnboarding}
                    className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-soft transition-colors hover:bg-berry"
                  >
                    <UserCog className="size-5" aria-hidden="true" />
                    <span>Finish Profile</span>
                  </Link>
                )}
                <Link
                  href={`${routes.patientAppointments}?mode=voice`}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-berry px-5 py-3 text-sm font-bold text-white shadow-soft transition-colors hover:bg-berry-dark"
                >
                  <Mic className="size-5" aria-hidden="true" />
                  <span>Book by Voice</span>
                </Link>
              </div>
            </div>
          </section>
        </Reveal>

        {/* Compact Horizontal Quick-Action Strip (Emergency, Health Centre, Help) */}
        <section data-tour="patient-quick-strip" aria-label="Quick emergency and support actions">
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
            <a
              href={`tel:${emergencyPhone}`}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full bg-rose-600 px-4 py-2 text-sm font-bold text-white shadow-xs transition-colors hover:bg-rose-700"
            >
              <PhoneCall className="size-4 shrink-0" aria-hidden="true" />
              <span>Emergency Call ({emergencyPhone})</span>
            </a>
            <a
              href={`tel:${healthCentrePhone.replace(/\s+/g, "")}`}
              className="glass-pill inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-ink transition-colors hover:border-berry/40 hover:text-berry"
            >
              <Phone className="size-4 shrink-0 text-berry" aria-hidden="true" />
              <span>Call Health Centre</span>
            </a>
            <a
              href="#patient-help"
              className="glass-pill inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold text-ink transition-colors hover:border-berry/40 hover:text-berry"
            >
              <HelpCircle className="size-4 shrink-0 text-berry" aria-hidden="true" />
              <span>Help &amp; Support</span>
            </a>
          </div>
        </section>

        {/* 2. Important Health Alerts & Recorded Vital Signs */}
        {activeAlerts.length > 0 && (
          <section aria-labelledby="health-alerts-heading" className="space-y-2.5">
            <h2 id="health-alerts-heading" className="sr-only">
              Important Health Alerts
            </h2>
            {activeAlerts.map((alert) => (
              <div
                key={alert.id}
                role="alert"
                className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-amber-950"
              >
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <p className="text-sm font-extrabold sm:text-base">{alert.title}</p>
                  <p className="mt-0.5 text-sm text-amber-900">{alert.recommended_action}</p>
                </div>
              </div>
            ))}
          </section>
        )}

        <Reveal direction="left" delay={0.03}>
          <section
            data-tour="patient-vitals-section"
            aria-labelledby="patient-vitals-heading"
            className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-blush text-berry">
                  <AnimatedPulseIcon className="size-5" />
                </span>
                <div>
                  <h2 id="patient-vitals-heading" className="text-lg font-extrabold text-ink sm:text-xl">
                    Your Vital Signs
                  </h2>
                  {latestVisit && (
                    <p className="text-xs text-muted sm:text-sm">
                      Last checked on {formatFriendlyDate(latestVisit.consultation_started_at.slice(0, 10))} at{" "}
                      {latestVisit.facility_name}
                    </p>
                  )}
                </div>
              </div>
              <Link
                href={routes.patientRecords}
                className="text-sm font-bold text-berry hover:underline"
              >
                Full Health Record →
              </Link>
            </div>

            {latestVitals ? (
              <StaggerGroup className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" stagger={0.05}>
                {vitalCards.map((v) => {
                  const Icon = v.icon;
                  return (
                    <StaggerItem
                      key={v.label}
                      className="rounded-2xl border border-line bg-warm p-3.5 transition-colors hover:border-berry/30 sm:p-4"
                    >
                      <Icon className={`size-5 ${v.iconClass}`} aria-hidden="true" />
                      <p className="mt-2 text-base font-extrabold text-ink sm:text-lg">
                        {v.value ?? <span className="text-sm font-medium text-muted">Not recorded</span>}
                      </p>
                      <p className="mt-0.5 text-xs font-medium text-muted">{v.label}</p>
                    </StaggerItem>
                  );
                })}
              </StaggerGroup>
            ) : (
              <div className="mt-4 rounded-2xl border border-line bg-warm p-4 text-sm text-muted">
                No vital signs recorded yet. Your blood pressure, temperature, heart rate, and weight will appear here after your clinic visit.
              </div>
            )}
          </section>
        </Reveal>

        {/* 3. Appointment Status & Upcoming Appointments */}
        <Reveal delay={0.05}>
          <section
            data-tour="patient-upcoming-appointment"
            aria-labelledby="upcoming-apt-heading"
            className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <CalendarCheck className="size-6 text-berry" aria-hidden="true" />
                <h2 id="upcoming-apt-heading" className="text-lg font-extrabold text-ink sm:text-xl">
                  Your Next Appointment
                </h2>
              </div>
              {activeUpcoming && (
                <span
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold sm:text-sm ${
                    formatFriendlyStatus(activeUpcoming.status).badgeClass
                  }`}
                >
                  {formatFriendlyStatus(activeUpcoming.status).label}
                </span>
              )}
            </div>

            {activeUpcoming ? (
              <div className="mt-4 flex flex-col justify-between gap-4 rounded-2xl border border-line bg-warm p-5 sm:flex-row sm:items-center">
                <div className="space-y-2">
                  <p className="text-base font-extrabold text-ink sm:text-lg">{activeUpcoming.service_name}</p>
                  <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted">
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <CalendarCheck className="size-4 text-berry" aria-hidden="true" />
                      {formatFriendlyDate(activeUpcoming.scheduled_date)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <Clock className="size-4 text-berry" aria-hidden="true" />
                      {activeUpcoming.scheduled_time || "Morning Clinic Queue"}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-ink">
                      <MapPin className="size-4 text-berry" aria-hidden="true" />
                      {activeUpcoming.facility_name}
                    </span>
                  </div>
                </div>

                <Link
                  href={`${routes.patientAppointments}#my-appointments`}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-berry px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-berry-dark"
                >
                  <span>View Appointment</span>
                  <ArrowRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <div className="mt-4 flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-warm p-5 sm:flex-row sm:items-center">
                <div>
                  <p className="text-base font-bold text-ink">No appointments yet.</p>
                  <p className="mt-1 text-sm text-muted">
                    Need to see a doctor, nurse, or midwife? Book by voice or fill a short form.
                  </p>
                </div>
                <Link
                  href={routes.patientAppointments}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-berry px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-berry-dark"
                >
                  <CalendarPlus className="size-5" aria-hidden="true" />
                  <span>Book Appointment</span>
                </Link>
              </div>
            )}
          </section>
        </Reveal>

        {/* 4. Quick Access to Main Patient Actions */}
        <section aria-labelledby="main-actions-heading" className="space-y-3">
          <h2 id="main-actions-heading" className="px-1 text-lg font-extrabold text-ink sm:text-xl">
            Quick Actions
          </h2>

          <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2" stagger={0.05}>
            {mainActions.map((action) => {
              const Icon = action.icon;
              return (
                <StaggerItem key={action.title}>
                  <Link
                    href={action.href}
                    data-tour={action.tourId}
                    className="group flex h-full items-center gap-4 rounded-3xl border border-line bg-white p-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-berry/35 hover:shadow-lift active:scale-[0.99]"
                  >
                    <span
                      className={`inline-flex size-14 shrink-0 items-center justify-center rounded-2xl ${action.accent}`}
                    >
                      <Icon className="size-7" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h3 className="text-base font-extrabold text-ink group-hover:text-berry sm:text-lg">
                        {action.title}
                      </h3>
                      <p className="mt-1 text-sm leading-relaxed text-muted">{action.description}</p>
                    </div>
                    <ArrowRight
                      className="size-5 shrink-0 text-berry transition-transform duration-200 group-hover:translate-x-1"
                      aria-hidden="true"
                    />
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </section>

        {/* 5. Health Centre Contact & Additional Resources */}
        <Reveal delay={0.08}>
          <section
            data-tour="patient-centre-contact"
            aria-labelledby="centre-contact-heading"
            className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 id="centre-contact-heading" className="text-lg font-extrabold text-ink sm:text-xl">
                  Your Health Centre Contact
                </h2>
                <p className="mt-1 text-sm text-muted">
                  {primaryFacility
                    ? `${primaryFacility.name} (${primaryFacility.ward} Ward) · Phone: ${healthCentrePhone}`
                    : `Okene LGA Primary Healthcare Support · Phone: ${healthCentrePhone}`}
                </p>
              </div>
              <div className="flex flex-wrap gap-2.5">
                <a
                  href={`tel:${healthCentrePhone.replace(/\s+/g, "")}`}
                  className="inline-flex min-h-11 items-center gap-2 rounded-2xl bg-soft px-4 py-2.5 text-sm font-bold text-berry hover:bg-blush"
                >
                  <Phone className="size-4" aria-hidden="true" />
                  <span>Call {healthCentrePhone}</span>
                </a>
                <Link
                  href={routes.centres}
                  className="inline-flex min-h-11 items-center gap-2 rounded-2xl border border-line bg-warm px-4 py-2.5 text-sm font-bold text-ink hover:border-berry/35"
                >
                  <MapPin className="size-4 text-berry" aria-hidden="true" />
                  <span>All Okene Clinics</span>
                </Link>
              </div>
            </div>
          </section>
        </Reveal>

        {/* 6. Help & Health Guides */}
        <Reveal delay={0.1}>
          <section
            id="patient-help"
            data-tour="patient-help-section"
            aria-labelledby="help-heading"
            className="rounded-3xl border border-berry/20 bg-soft p-5 shadow-soft sm:p-7"
          >
            <div className="flex items-center gap-2.5">
              <Bell className="size-6 text-berry" aria-hidden="true" />
              <h2 id="help-heading" className="text-lg font-extrabold text-ink sm:text-xl">
                Help &amp; Health Guides
              </h2>
            </div>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Simple steps to get care, even if this is your first time using a health app:
            </p>

            <ol className="mt-4 grid gap-3 text-sm text-ink sm:grid-cols-3">
              <li className="rounded-2xl border border-line bg-white p-4">
                <span className="font-extrabold text-berry">1. Book a Visit:</span> Tap{" "}
                <strong>Book Appointment</strong> and speak naturally or pick your clinic and date.
              </li>
              <li className="rounded-2xl border border-line bg-white p-4">
                <span className="font-extrabold text-berry">2. Ask a Nurse or Doctor:</span> Tap{" "}
                <strong>Talk to a Nurse or Doctor</strong> to send a message or voice note.
              </li>
              <li className="rounded-2xl border border-line bg-white p-4">
                <span className="font-extrabold text-berry">3. Emergency:</span> If you have severe pain, heavy
                bleeding, or trouble breathing, call <strong>{emergencyPhone}</strong> or go straight to{" "}
                <strong>Reference Hospital, Okene</strong>.
              </li>
            </ol>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Link
                href={routes.education}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-berry px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-berry-dark"
              >
                <span>Read Health Guides</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <TourTriggerButton label="Take a Guided Tour" />
            </div>
          </section>
        </Reveal>
      </main>
    </div>
  );
}
