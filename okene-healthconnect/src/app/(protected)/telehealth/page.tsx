import type { Metadata } from "next";
import { Suspense } from "react";
import { Video } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { TelehealthWorkspace } from "@/components/telehealth/telehealth-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { TELEHEALTH_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchPatientDirectory } from "@/lib/patients/api";
import { fetchTelehealthSessions, fetchTelehealthThread } from "@/lib/telehealth/api";

export const metadata: Metadata = {
  title: "Telehealth & Remote Consultation",
};

type TelehealthPageProps = {
  searchParams: Promise<{ session?: string }>;
};

async function TelehealthPageContent({ searchParams }: TelehealthPageProps) {
  const profile = await requireRole(TELEHEALTH_ROLES, {
    loginRedirect: routes.login,
    attemptedPath: routes.telehealth,
  });

  const sp = await searchParams;
  const isPatient = profile.role === "patient";
  const canStartAsStaff = profile.role === "clinician" || profile.role === "nurse_midwife";
  const canReply = isPatient || canStartAsStaff || profile.role === "phc_admin";

  const [sessions, patientDir] = await Promise.all([
    fetchTelehealthSessions(),
    canStartAsStaff ? fetchPatientDirectory({ scope: "facility" }) : Promise.resolve({ count: 0, results: [] }),
  ]);

  const hasExplicitSelection = Boolean(sp.session);
  const selectedId = sp.session || sessions[0]?.id || "";
  const activeThread = selectedId ? await fetchTelehealthThread(selectedId) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="telehealth" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-4 px-3 py-4 sm:space-y-6 sm:px-8 sm:py-8">
        <div className={hasExplicitSelection ? "hidden lg:block" : ""}>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Video className="size-3.5" aria-hidden="true" />
            Telehealth &amp; Remote Consultation
          </span>
          <h1 className="mt-2.5 text-xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Remote Consultation &amp; Messaging
          </h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            Connect securely with your Okene PHC care team via text, voice notes, medical documents, and live calls.
          </p>
        </div>

        <TelehealthWorkspace
          key={selectedId || "none"}
          sessions={sessions}
          activeThread={activeThread}
          hasExplicitSelection={hasExplicitSelection}
          patients={patientDir.results}
          currentUserId={profile.id}
          currentUserName={`${profile.firstName} ${profile.lastName}`.trim() || profile.email || "User"}
          currentUserRole={profile.role}
          isPatient={isPatient}
          canStartAsStaff={canStartAsStaff}
          canReply={canReply}
        />
      </main>
    </div>
  );
}

export default function TelehealthPage(props: TelehealthPageProps) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <TelehealthPageContent {...props} />
    </Suspense>
  );
}
