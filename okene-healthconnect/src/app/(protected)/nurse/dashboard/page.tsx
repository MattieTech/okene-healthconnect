import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "Nurse & Midwife Workspace" };

export default function NurseDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="nurse_midwife"
        attemptedPath={routes.nurseDashboard}
        loginRedirect={routes.staffLogin}
        heading="Maternal, Child Health & Nursing Workspace"
      />
    </Suspense>
  );
}
