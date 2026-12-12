import type { Metadata } from "next";
import { Suspense } from "react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { PatientSimpleDashboard } from "@/components/patients/patient-simple-dashboard";
import { routes } from "@/config/site";
import { fetchAppointmentsList } from "@/lib/appointments/api";
import { fetchWorkspaceOverview, requireRole } from "@/lib/auth/server";

export const metadata: Metadata = { title: "Patient & Caregiver Home" };

async function PatientDashboardContent() {
  const [profile, overview, aptData] = await Promise.all([
    requireRole(["patient"], {
      loginRedirect: routes.login,
      attemptedPath: routes.patientDashboard,
    }),
    fetchWorkspaceOverview(),
    fetchAppointmentsList(),
  ]);

  return (
    <PatientSimpleDashboard
      profile={profile}
      overview={overview}
      appointments={aptData.results}
    />
  );
}

export default function PatientDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <PatientDashboardContent />
    </Suspense>
  );
}
