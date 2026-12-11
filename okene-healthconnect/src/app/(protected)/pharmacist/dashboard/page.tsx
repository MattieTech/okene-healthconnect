import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { RoleWorkspaceShell, WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

export const metadata: Metadata = { title: "Pharmacist & Inventory Workspace" };

export default function PharmacistDashboardPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <RoleWorkspaceShell
        role="pharmacist"
        attemptedPath={routes.pharmacistDashboard}
        loginRedirect={routes.staffLogin}
        heading="Pharmacy, FEFO Dispensing & Essential Drug Inventory"
      />
    </Suspense>
  );
}
