import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "Patient & Caregiver Workspace" };

export default function PatientDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="patient"
        attemptedPath={routes.patientDashboard}
        loginRedirect={routes.login}
        heading="Patient & Caregiver Health Portal"
      />
    </Suspense>
  );
}
