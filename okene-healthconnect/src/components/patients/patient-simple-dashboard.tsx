import Link from "next/link";
import {
  ArrowRight,
  Bell,
  CalendarCheck,
  CalendarPlus,
  Clock,
  FileHeart,
  HeartPulse,
  HelpCircle,
  MapPin,
  MessageCircleHeart,
  Phone,
  UserCog,
} from "lucide-react";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { TourTriggerButton } from "@/components/tour/tour-trigger-button";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes, siteConfig } from "@/config/site";
import type { AppointmentItem } from "@/lib/appointments/types";
import type { UserProfileSummary, WorkspaceOverviewData } from "@/lib/auth/server";

type PatientSimpleDashboardProps = {
  profile: UserProfileSummary;
  overview: WorkspaceOverviewData | null;
  appointments: AppointmentItem[];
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

export function PatientSimpleDashboard({ profile, overview, appointments }: PatientSimpleDashboardProps) {
  const firstName = profile.firstName?.trim() || "Friend";

  const activeUpcoming = [...appointments]
    .filter((a) => ["scheduled", "checked_in", "triaged", "in_consultation"].includes(a.status))
    .sort((a, b) => a.scheduled_date.localeCompare(b.scheduled_date))[0];

  const mainActions = [
    {
      tourId: "patient-action-book",
      title: "Book an Appointment",
      description: "Pick a health centre, date, and time for your check-up.",
      href: routes.patientAppointments,
      icon: CalendarPlus,
      accent: "bg-berry text-white",
    },
    {
      tourId: "patient-action-appointments",
      title: "My Appointments",
      description: "See your booked visits, change a date, or check your queue number.",
      href: `${routes.patientAppointments}#my-appointments`,
      icon: CalendarCheck,
      accent: "bg-blush text-berry",
    },
    {
      tourId: "patient-action-telehealth",
      title: "Talk to a Healthcare Provider",
      description: "Send a message, voice note, or start a call with a nurse or doctor.",
      href: routes.telehealth,
      icon: MessageCircleHeart,
      accent: "bg-blush text-berry",
    },
    {
      tourId: "patient-action-records",
      title: "My Health Records",
      description: "Open your health summary, child records, and QR Health Card.",
      href: routes.patientRecords,
      icon: FileHeart,
      accent: "bg-blush text-berry",
    },
    {
      tourId: "patient-action-centres",
      title: "Find a Health Facility",
      description: "See Primary Healthcare Centres open near you in Okene LGA.",
      href: routes.centres,
      icon: MapPin,
      accent: "bg-blush text-berry",
    },
    {
      tourId: "patient-action-help",
      title: "Get Help",
      description: "Read simple step-by-step instructions or call our support line.",
      href: "#patient-help",
      icon: HelpCircle,
      accent: "bg-soft text-berry",
    },
  ];

  const reminders: { title: string; body: string; href: string; cta: string }[] = [];
  if (activeUpcoming) {
    reminders.push({
      title: "Upcoming Clinic Visit",
      body: `You have a ${activeUpcoming.service_name} visit at ${activeUpcoming.facility_name} on ${formatFriendlyDate(activeUpcoming.scheduled_date)}. Please arrive 15 minutes early with your QR card.`,
      href: routes.patientAppointments,
      cta: "View Visit Details",
    });
  }
  if (!profile.onboardingCompleted) {
    reminders.push({
      title: "Finish Your Profile",
      body: "Add your ward and emergency contact person so your health centre can reach you quickly if needed.",
      href: routes.patientOnboarding,
      cta: "Complete Profile",
    });
  }
  reminders.push({
    title: "Health Tips for You & Your Family",
    body: "Read simple guides on malaria prevention, antenatal care, and child immunisation in English and Ebira.",
    href: routes.education,
    cta: "Read Health Guides",
  });

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="dashboard" />

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        {/* 1. Welcome Section */}
        <Reveal>
          <section
            data-tour="patient-welcome-card"
            className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-8"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
                  Hello, {firstName}
                </h1>
                <p className="mt-2 text-base text-muted sm:text-lg">
                  Welcome to Okene HealthConnect. How can we help you today?
                </p>
                {overview?.patient_card?.patient_number && (
                  <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-soft px-3.5 py-1.5 text-xs font-bold text-berry sm:text-sm">
                    Your Health ID: <span className="font-mono">{overview.patient_card.patient_number}</span>
                  </p>
                )}
              </div>

              {!profile.onboardingCompleted && (
                <Link
                  href={routes.patientOnboarding}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-accent px-5 py-3 text-sm font-bold text-white shadow-soft transition-colors hover:bg-berry"
                >
                  <UserCog className="size-5" aria-hidden="true" />
                  <span>Complete Profile Setup</span>
                </Link>
              )}
            </div>
          </section>
        </Reveal>

        {/* 2. Main Action Cards */}
        <section aria-labelledby="main-actions-heading" className="space-y-3">
          <h2 id="main-actions-heading" className="px-1 text-lg font-extrabold text-ink sm:text-xl">
            What would you like to do?
          </h2>

          <StaggerGroup className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3" stagger={0.05}>
            {mainActions.map((action) => {
              const Icon = action.icon;
              return (
                <StaggerItem key={action.title}>
                  <Link
                    href={action.href}
                    data-tour={action.tourId}
                    className="group flex h-full flex-col justify-between rounded-3xl border border-line bg-white p-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-berry/35 hover:shadow-lift active:scale-[0.99] sm:p-6"
                  >
                    <div>
                      <span
                        className={`inline-flex size-14 items-center justify-center rounded-2xl ${action.accent}`}
                      >
                        <Icon className="size-7" aria-hidden="true" />
                      </span>
                      <h3 className="mt-4 text-lg font-extrabold text-ink group-hover:text-berry">
                        {action.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-muted">{action.description}</p>
                    </div>

                    <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-berry">
                      <span>Open</span>
                      <ArrowRight
                        className="size-4 transition-transform duration-200 group-hover:translate-x-1"
                        aria-hidden="true"
                      />
                    </div>
                  </Link>
                </StaggerItem>
              );
            })}
          </StaggerGroup>
        </section>

        {/* 3. Upcoming Appointment */}
        <Reveal delay={0.05}>
          <section
            data-tour="patient-upcoming-appointment"
            aria-labelledby="upcoming-apt-heading"
            className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7"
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
                  className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold ${
                    formatFriendlyStatus(activeUpcoming.status).badgeClass
                  }`}
                >
                  {formatFriendlyStatus(activeUpcoming.status).label}
                </span>
              )}
            </div>

            {activeUpcoming ? (
              <div className="mt-4 flex flex-col justify-between gap-5 rounded-2xl border border-line bg-warm p-5 sm:flex-row sm:items-center">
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
                  <p className="text-base font-bold text-ink">You have no upcoming appointment right now.</p>
                  <p className="mt-1 text-sm text-muted">
                    Need to see a doctor, nurse, or midwife? Book a visit in a few easy taps.
                  </p>
                </div>
                <Link
                  href={routes.patientAppointments}
                  className="inline-flex min-h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-berry px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-berry-dark"
                >
                  <CalendarPlus className="size-5" aria-hidden="true" />
                  <span>Book an Appointment</span>
                </Link>
              </div>
            )}
          </section>
        </Reveal>

        {/* 4. Health Reminders */}
        <Reveal delay={0.08}>
          <section
            data-tour="patient-health-reminders"
            aria-labelledby="reminders-heading"
            className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7"
          >
            <div className="flex items-center gap-2.5">
              <Bell className="size-6 text-berry" aria-hidden="true" />
              <h2 id="reminders-heading" className="text-lg font-extrabold text-ink sm:text-xl">
                Health Reminders
              </h2>
            </div>

            <div className="mt-4 grid gap-3.5 sm:grid-cols-2">
              {reminders.map((rem) => (
                <div
                  key={rem.title}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-warm p-4 sm:p-5"
                >
                  <div>
                    <p className="inline-flex items-center gap-1.5 text-sm font-extrabold text-ink">
                      <HeartPulse className="size-4 text-berry" aria-hidden="true" />
                      {rem.title}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted">{rem.body}</p>
                  </div>
                  <Link
                    href={rem.href}
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-berry hover:underline"
                  >
                    <span>{rem.cta}</span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                </div>
              ))}
            </div>
          </section>
        </Reveal>

        {/* 5. Help & Support */}
        <Reveal delay={0.1}>
          <section
            id="patient-help"
            data-tour="patient-help-section"
            aria-labelledby="help-heading"
            className="rounded-3xl border border-berry/20 bg-soft p-6 shadow-soft sm:p-7"
          >
            <div className="flex items-center gap-2.5">
              <HelpCircle className="size-6 text-berry" aria-hidden="true" />
              <h2 id="help-heading" className="text-lg font-extrabold text-ink sm:text-xl">
                Need Help Using Okene HealthConnect?
              </h2>
            </div>
            <p className="mt-2 text-sm text-muted sm:text-base">
              Here is how to get care quickly, even if this is your first time using a health app:
            </p>

            <ol className="mt-4 grid gap-3 text-sm text-ink sm:grid-cols-3">
              <li className="rounded-2xl border border-line bg-white p-4">
                <span className="font-extrabold text-berry">1. Book a Visit:</span> Tap{" "}
                <strong>Book an Appointment</strong>, pick your nearest Okene clinic, and choose a date.
              </li>
              <li className="rounded-2xl border border-line bg-white p-4">
                <span className="font-extrabold text-berry">2. Ask a Nurse or Doctor:</span> Tap{" "}
                <strong>Talk to a Healthcare Provider</strong> to send a text, voice note, or call.
              </li>
              <li className="rounded-2xl border border-line bg-white p-4">
                <span className="font-extrabold text-berry">3. Emergency Care:</span> If you have severe pain,
                bleeding, or trouble breathing, go straight to the nearest PHC or{" "}
                <strong>Reference Hospital, Okene</strong>.
              </li>
            </ol>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <a
                href={`tel:${siteConfig.contact.phone.replace(/\s+/g, "")}`}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-berry px-5 py-3 text-sm font-bold text-white transition-colors hover:bg-berry-dark"
              >
                <Phone className="size-4" aria-hidden="true" />
                <span>Call Support: {siteConfig.contact.phone}</span>
              </a>
              <Link
                href={routes.centres}
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl border border-line bg-white px-5 py-3 text-sm font-bold text-ink transition-colors hover:border-berry/35 hover:text-berry"
              >
                <MapPin className="size-4 text-berry" aria-hidden="true" />
                <span>See All Okene Clinics</span>
              </Link>
              <TourTriggerButton label="Take a Guided Tour" />
            </div>
          </section>
        </Reveal>
      </main>
    </div>
  );
}
