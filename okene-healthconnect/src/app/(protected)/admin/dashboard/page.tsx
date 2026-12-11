import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "PHC Administrator Workspace" };

export default function AdminDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="phc_admin"
        attemptedPath={routes.adminDashboard}
        loginRedirect={routes.staffLogin}
        heading="Primary Healthcare Centre Operational Administration"
      />
    </Suspense>
  );
}
