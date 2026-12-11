import type { Metadata } from "next";
import { Suspense } from "react";
import { Stethoscope } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { ClinicalConsultationWorkspace } from "@/components/consultations/clinical-consultation-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { fetchAppointmentsList } from "@/lib/appointments/api";
import { CLINICAL_CARE_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchFormularyDrugs, fetchRecentVitals, fetchVisitsList } from "@/lib/consultations/api";
import { fetchPatientDirectory } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Clinical Consultations & Vital Signs",
};

async function ConsultationsPageContent() {
  const profile = await requireRole(CLINICAL_CARE_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.consultations,
  });

  const [patientsDir, aptsData, drugs, visits, recentVitals] = await Promise.all([
    fetchPatientDirectory({ scope: "facility" }),
    fetchAppointmentsList(),
    fetchFormularyDrugs(),
    fetchVisitsList(),
    fetchRecentVitals(),
  ]);

  const activeQueue = aptsData.results.filter((a) =>
    ["checked_in", "triaged", "in_consultation", "scheduled"].includes(a.status),
  );

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="consultations" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Stethoscope className="size-3.5" aria-hidden="true" />
            Module E · Clinical Consultation &amp; Triage Vitals
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Outpatient Consultations, Vitals &amp; Prescribing
          </h1>
          <p className="mt-1 text-sm text-muted">
            Capture patient vital signs with automatic threshold alerts, document outpatient encounters, enroll chronic
            patients, and issue electronic prescriptions.
          </p>
        </div>

        <ClinicalConsultationWorkspace
          patients={patientsDir.results}
          queueAppointments={activeQueue}
          drugs={drugs}
          visits={visits}
          recentVitals={recentVitals}
          canAuthorConsultations={profile.permissions.includes("consultations:write")}
        />
      </main>
    </div>
  );
}

export default function ConsultationsPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <ConsultationsPageContent />
    </Suspense>
  );
}
