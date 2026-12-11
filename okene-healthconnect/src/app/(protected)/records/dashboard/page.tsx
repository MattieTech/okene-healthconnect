import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "Medical Records Officer Workspace" };

export default function RecordsDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="records_officer"
        attemptedPath={routes.recordsDashboard}
        loginRedirect={routes.staffLogin}
        heading="Patient Registration, QR Cards & Smart Queue Desk"
      />
    </Suspense>
  );
}
