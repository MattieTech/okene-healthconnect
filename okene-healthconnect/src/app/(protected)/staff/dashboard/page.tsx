import { Suspense } from "react";
import { redirect } from "next/navigation";
import { routes } from "@/config/site";
import { getDashboardForRole, STAFF_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";

async function StaffCanonicalRedirect(): Promise<null> {
  const profile = await requireRole(STAFF_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.staffDashboard,
  });
  redirect(getDashboardForRole(profile.role));
}

export default function StaffDashboardRedirectPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <StaffCanonicalRedirect />
    </Suspense>
  );
}
