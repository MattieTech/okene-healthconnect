import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarClock } from "lucide-react";
import { PatientAppointmentsView } from "@/components/appointments/patient-appointments-view";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { fetchAppointmentsList, fetchFacilitiesAndServices } from "@/lib/appointments/api";
import { requireRole } from "@/lib/auth/server";
import { fetchMyPatientPortalRecords } from "@/lib/patients/api";
import type { PatientEhrRecord } from "@/lib/patients/types";

export const metadata: Metadata = {
  title: "My Appointments & Queue Status",
};

async function PatientAppointmentsContent({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  const [profile, aptData, catalog, portalRecords, params] = await Promise.all([
    requireRole(["patient"], {
      loginRedirect: routes.login,
      attemptedPath: routes.patientAppointments,
    }),
    fetchAppointmentsList(),
    fetchFacilitiesAndServices(),
    fetchMyPatientPortalRecords(),
    searchParams,
  ]);
  const initialMode = params.mode === "voice" ? "voice" : "manual";

  const profiles: PatientEhrRecord[] = [];
  if (portalRecords?.own_record) profiles.push(portalRecords.own_record);
  if (portalRecords?.dependents) profiles.push(...portalRecords.dependents);

  const todayIso = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="patient_appointments" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <CalendarClock className="size-3.5" aria-hidden="true" />
            Patient Appointment &amp; Queue Portal
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Appointments &amp; Waiting Queue Position
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Book visits for yourself or your linked children, reschedule when plans change, and track your live queue
            number after checking in.
          </p>
        </div>

        <PatientAppointmentsView
          appointments={aptData.results}
          facilities={catalog.facilities}
          services={catalog.services}
          profiles={profiles}
          todayIso={todayIso}
          initialMode={initialMode}
        />
      </main>
    </div>
  );
}

export default function PatientAppointmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string }>;
}) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <PatientAppointmentsContent searchParams={searchParams} />
    </Suspense>
  );
}
