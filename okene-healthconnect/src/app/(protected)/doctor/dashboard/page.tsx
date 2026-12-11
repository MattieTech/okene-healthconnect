import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "Medical Officer / Clinician Workspace" };

export default function DoctorDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="clinician"
        attemptedPath={routes.doctorDashboard}
        loginRedirect={routes.staffLogin}
        heading="Medical Officer & Clinical Consultation Workspace"
      />
    </Suspense>
  );
}
