import type { Metadata } from "next";
import { Suspense } from "react";
import { CalendarClock } from "lucide-react";
import { StaffQueueWorkspace } from "@/components/appointments/staff-queue-workspace";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { fetchAppointmentsList, fetchFacilitiesAndServices, fetchStaffQueueBoard } from "@/lib/appointments/api";
import { APPOINTMENT_STAFF_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchPatientDirectory } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Appointments, Triage & Smart Waiting Queue",
};

type SearchParamsPromise = Promise<{ date?: string; status?: string }>;

async function StaffAppointmentsContent({ searchParams }: { searchParams: SearchParamsPromise }) {
  const [profile, params] = await Promise.all([
    requireRole(APPOINTMENT_STAFF_ROLES, {
      loginRedirect: routes.staffLogin,
      attemptedPath: routes.appointments,
    }),
    searchParams,
  ]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const hasExplicitDate = typeof params.date === "string" && params.date.length > 0;
  const selectedDate = hasExplicitDate ? params.date! : todayIso;
  const statusFilter = typeof params.status === "string" ? params.status : "";

  const [board, apts, catalog, directory] = await Promise.all([
    fetchStaffQueueBoard(selectedDate),
    fetchAppointmentsList({
      date: hasExplicitDate ? selectedDate : undefined,
      all_dates: !hasExplicitDate,
      status: statusFilter,
    }),
    fetchFacilitiesAndServices(),
    fetchPatientDirectory({ scope: "facility" }),
  ]);

  const isClinical = profile.role === "clinician" || profile.role === "nurse_midwife";

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="appointments" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
              <CalendarClock className="size-3.5" aria-hidden="true" />
              Appointments &amp; Waiting Queue
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              {board?.facility?.name ?? profile.facilityName ?? "No Healthcare Centre Assigned"} — Live Queue &amp; Bookings
            </h1>
            <p className="mt-1 text-sm text-muted">
              Manage check-ins, clinical triage priority, waiting times, rescheduling, and missed-visit follow-ups.
            </p>
          </div>

          <form method="GET" action={routes.appointments} className="flex items-center gap-2">
            <label htmlFor="queue-date" className="sr-only">
              Queue Date
            </label>
            <input
              id="queue-date"
              type="date"
              name="date"
              defaultValue={selectedDate}
              className="h-10 rounded-xl border border-line bg-white px-3 text-sm text-ink"
            />
            <button
              type="submit"
              className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-berry px-4 text-xs font-semibold text-white hover:bg-berry-dark"
            >
              Load Date
            </button>
          </form>
        </div>

        <StaffQueueWorkspace
          board={board}
          appointments={apts.results}
          services={catalog.services}
          patients={directory.results}
          isClinical={isClinical}
          todayIso={todayIso}
          selectedDate={selectedDate}
          activeStatus={statusFilter}
        />
      </main>
    </div>
  );
}

export default function AppointmentsPage({ searchParams }: { searchParams: SearchParamsPromise }) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <StaffAppointmentsContent searchParams={searchParams} />
    </Suspense>
  );
}
