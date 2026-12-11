import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "LGA Health Supervisor Workspace" };

export default function SupervisorDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="lga_supervisor"
        attemptedPath={routes.supervisorDashboard}
        loginRedirect={routes.staffLogin}
        heading="Okene LGA Aggregated Health Monitoring & Evaluation"
      />
    </Suspense>
  );
}
