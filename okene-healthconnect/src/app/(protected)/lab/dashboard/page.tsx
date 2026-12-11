import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "Laboratory Personnel Workspace" };

export default function LabDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="lab_personnel"
        attemptedPath={routes.labDashboard}
        loginRedirect={routes.staffLogin}
        heading="Diagnostic Laboratory & Results Workspace"
      />
    </Suspense>
  );
}
