import type { Metadata } from "next";
import { Suspense } from "react";
import { Send } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { ReferralsWorkspace } from "@/components/referrals/referrals-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { REFERRAL_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchAllFacilitiesForReferral, fetchReferralsList } from "@/lib/lab_referrals/api";
import { fetchPatientDirectory } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Electronic Referrals & Counter-Referrals",
};

async function ReferralsPageContent() {
  const profile = await requireRole(REFERRAL_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.referrals,
  });

  const canCreateReferral = profile.role === "clinician" || profile.role === "nurse_midwife";
  const canManageReferral =
    profile.role === "clinician" ||
    profile.role === "nurse_midwife" ||
    profile.role === "records_officer" ||
    profile.role === "phc_admin";

  const [referralsData, patientDir, facilities] = await Promise.all([
    fetchReferralsList(),
    canCreateReferral ? fetchPatientDirectory({ scope: "facility" }) : Promise.resolve({ count: 0, results: [] }),
    fetchAllFacilitiesForReferral(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="referrals" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div className="print:hidden">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Send className="size-3.5" aria-hidden="true" />
            Module H · Electronic Referral &amp; Counter-Referral
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Electronic Referrals &amp; Closed-Loop Counter-Referrals
          </h1>
          <p className="mt-1 text-sm text-muted">
            Issue urgency-graded referrals to Reference Hospital, Okene or partner PHCs, generate printable referral
            slips, track attendance, and record counter-referral outcomes back to the primary care team.
          </p>
        </div>

        <ReferralsWorkspace
          data={referralsData}
          patients={patientDir.results}
          facilities={facilities}
          currentFacilityId={profile.facilityId ?? undefined}
          canCreateReferral={canCreateReferral}
          canManageReferral={canManageReferral}
        />
      </main>
    </div>
  );
}

export default function ReferralsPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <ReferralsPageContent />
    </Suspense>
  );
}
