import type { Metadata } from "next";
import { Suspense } from "react";
import { Baby, FileHeart } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { EhrRecordView } from "@/components/patients/ehr-record-view";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { requireRole } from "@/lib/auth/server";
import { fetchMyPatientPortalRecords } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "My Health Record & Printable QR Card",
};

async function PatientOwnRecordsContent() {
  const [profile, portalData] = await Promise.all([
    requireRole(["patient"], {
      loginRedirect: routes.login,
      attemptedPath: routes.patientRecords,
    }),
    fetchMyPatientPortalRecords(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="patient_records" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-8 px-5 py-8 sm:px-8 sm:py-10">
        <div className="print:hidden">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <FileHeart className="size-3.5" aria-hidden="true" />
            Unified Personal &amp; Family Health Record
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            My Health Summary &amp; Digital Patient Card
          </h1>
          <p className="mt-1.5 text-sm text-muted">
            Present your Digital Patient QR Card at any participating Primary Healthcare Centre in Okene LGA.
          </p>
        </div>

        {portalData?.own_record ? (
          <EhrRecordView
            record={portalData.own_record}
            canEditDemographics={false}
            canAuthorClinical={false}
          />
        ) : (
          <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
            <p className="text-base font-bold text-ink">No clinical record linked yet</p>
            <p className="mt-2 text-sm text-muted">
              Visit any participating Okene Primary Healthcare Centre to complete identity verification and activate your
              longitudinal EHR.
            </p>
          </div>
        )}

        {portalData && portalData.dependents.length > 0 && (
          <div className="space-y-6 pt-4 print:hidden">
            <div className="flex items-center gap-2.5 border-t border-line pt-8">
              <Baby className="size-6 text-berry" aria-hidden="true" />
              <div>
                <h2 className="text-xl font-extrabold text-ink">
                  Linked Children &amp; Dependent Records ({portalData.dependents.length})
                </h2>
                <p className="text-xs text-muted">
                  Child growth, immunisation milestones, and digital QR cards linked to your caregiver profile.
                </p>
              </div>
            </div>

            {portalData.dependents.map((dep) => (
              <EhrRecordView
                key={dep.id}
                record={dep}
                canEditDemographics={false}
                canAuthorClinical={false}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default function PatientOwnRecordsPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <PatientOwnRecordsContent />
    </Suspense>
  );
}
