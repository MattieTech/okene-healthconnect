import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "Community Health Worker Workspace" };

export default function ChwDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="chw"
        attemptedPath={routes.chwDashboard}
        loginRedirect={routes.staffLogin}
        heading="Community Health & Outreach Workspace"
      />
    </Suspense>
  );
}
