import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { EhrRecordView } from "@/components/patients/ehr-record-view";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { PATIENT_REGISTRY_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchPatientEhrById } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Longitudinal Patient EHR & Digital QR Card",
};

type ParamsPromise = Promise<{ id: string }>;

async function PatientEhrDetailContent({ params }: { params: ParamsPromise }) {
  const { id } = await params;
  const profile = await requireRole(PATIENT_REGISTRY_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: `/patients/${id}`,
  });

  const record = await fetchPatientEhrById(id);
  if (!record) {
    notFound();
  }

  const canEditDemographics = profile.permissions.includes("patients:register");
  const canAuthorClinical = profile.permissions.includes("patients:read_clinical");

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="patients" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Link
            href={routes.patients}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink transition-colors hover:bg-soft hover:text-berry"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Patient Registry
          </Link>
          <span className="text-xs text-muted">
            Access audited · Viewed as <strong className="text-ink">{profile.roleLabel}</strong>
          </span>
        </div>

        <EhrRecordView
          record={record}
          canEditDemographics={canEditDemographics}
          canAuthorClinical={canAuthorClinical}
        />
      </main>
    </div>
  );
}

export default function PatientDetailPage({ params }: { params: ParamsPromise }) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <PatientEhrDetailContent params={params} />
    </Suspense>
  );
}
