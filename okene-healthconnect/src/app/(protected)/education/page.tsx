import type { Metadata } from "next";
import { Suspense } from "react";
import { BookOpen } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { EducationWorkspace } from "@/components/education/education-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { USER_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import {
  fetchEducationArticles,
  fetchFeedbackReport,
  fetchNotificationInbox,
} from "@/lib/community_notifications/api";
import { fetchAllFacilitiesForReferral } from "@/lib/lab_referrals/api";
import { fetchPatientDirectory } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Health Education, Notifications & Feedback",
};

async function EducationPageContent() {
  const profile = await requireRole(USER_ROLES, {
    loginRedirect: routes.login,
    attemptedPath: routes.education,
  });

  const canSendNotifications =
    profile.role === "chw" ||
    profile.role === "nurse_midwife" ||
    profile.role === "clinician" ||
    profile.role === "records_officer" ||
    profile.role === "pharmacist" ||
    profile.role === "phc_admin";

  const canViewFeedbackReport =
    profile.role === "phc_admin" ||
    profile.role === "lga_supervisor" ||
    profile.role === "system_admin" ||
    profile.role === "records_officer";

  const [articles, inbox, feedbackReport, facilities, patientDir] = await Promise.all([
    fetchEducationArticles(),
    fetchNotificationInbox(),
    canViewFeedbackReport ? fetchFeedbackReport() : Promise.resolve(null),
    fetchAllFacilitiesForReferral(),
    canSendNotifications ? fetchPatientDirectory({ scope: "facility" }) : Promise.resolve({ count: 0, results: [] }),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="education" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <BookOpen className="size-3.5" aria-hidden="true" />
            Module J · Multilingual Health Education, Notifications &amp; Feedback
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Health Education (EN / Ebira), Reminders &amp; Service Quality
          </h1>
          <p className="mt-1 text-sm text-muted">
            Read validated maternal, child nutrition, and disease-prevention guides in English and Ebira, manage SMS/in-app
            reminders, and submit anonymous PHC service quality ratings.
          </p>
        </div>

        <EducationWorkspace
          articles={articles}
          inbox={inbox}
          feedbackReport={feedbackReport}
          facilities={facilities}
          patients={patientDir.results}
          canSendNotifications={canSendNotifications}
          canViewFeedbackReport={canViewFeedbackReport}
        />
      </main>
    </div>
  );
}

export default function EducationPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <EducationPageContent />
    </Suspense>
  );
}
