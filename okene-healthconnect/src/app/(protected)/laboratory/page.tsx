import type { Metadata } from "next";
import { Suspense } from "react";
import { Microscope } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { LabWorkspace } from "@/components/laboratory/lab-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { LAB_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchAllFacilitiesForReferral, fetchLabRequests } from "@/lib/lab_referrals/api";
import { fetchPatientDirectory } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Laboratory Management & Diagnostic Queue",
};

async function LaboratoryPageContent() {
  const profile = await requireRole(LAB_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.laboratory,
  });

  const canRequestTests =
    profile.role === "clinician" ||
    profile.role === "nurse_midwife" ||
    profile.role === "phc_admin";
  const canRecordResults =
    profile.role === "lab_personnel" ||
    profile.role === "clinician" ||
    profile.role === "phc_admin";

  const [labData, patientDir, facilities] = await Promise.all([
    fetchLabRequests(),
    canRequestTests ? fetchPatientDirectory({ scope: "facility" }) : Promise.resolve({ count: 0, results: [] }),
    fetchAllFacilitiesForReferral(),
  ]);

  const currentFacility = facilities.find((f) => f.id === profile.facilityId);
  const facilityHasLab = currentFacility?.has_laboratory ?? true;

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="laboratory" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Microscope className="size-3.5" aria-hidden="true" />
            Module G · Capability-Gated Laboratory Management
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Laboratory Investigations &amp; Diagnostic Results
          </h1>
          <p className="mt-1 text-sm text-muted">
            Order facility investigations, track specimen progress, record diagnostic results with abnormal value alerts,
            and route external laboratory requests when a PHC lacks on-site lab capability.
          </p>
        </div>

        <LabWorkspace
          data={labData}
          patients={patientDir.results}
          canRequestTests={canRequestTests}
          canRecordResults={canRecordResults}
          facilityHasLab={facilityHasLab}
        />
      </main>
    </div>
  );
}

export default function LaboratoryPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <LaboratoryPageContent />
    </Suspense>
  );
}
