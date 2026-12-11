import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "System Administrator Workspace" };

export default function SuperAdminDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="system_admin"
        attemptedPath={routes.superAdminDashboard}
        loginRedirect={routes.staffLogin}
        heading="System Governance, RBAC & Cryptographic Security Console"
      />
    </Suspense>
  );
}
