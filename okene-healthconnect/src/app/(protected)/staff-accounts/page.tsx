import type { Metadata } from "next";
import { Suspense } from "react";
import { UserCog } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { StaffAccountsWorkspace } from "@/components/staff/staff-accounts-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { STAFF_MANAGEMENT_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchAllFacilitiesForReferral } from "@/lib/lab_referrals/api";
import { fetchStaffAccounts } from "@/lib/staff_accounts/api";

export const metadata: Metadata = {
  title: "Staff Accounts & Role Management",
};

async function StaffAccountsPageContent({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const [profile, params] = await Promise.all([
    requireRole(STAFF_MANAGEMENT_ROLES, {
      loginRedirect: routes.staffLogin,
      attemptedPath: routes.staffAccounts,
    }),
    searchParams,
  ]);

  const [staff, facilities] = await Promise.all([
    fetchStaffAccounts(),
    fetchAllFacilitiesForReferral(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="staff_accounts" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <UserCog className="size-3.5" aria-hidden="true" />
            Staff Accounts &amp; Facility Roles
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Manage Okene PHC Staff Accounts
          </h1>
          <p className="mt-1 text-sm text-muted">
            Create and manage accounts for Medical Officers, Nurses/Midwives, CHWs, Pharmacists, Lab Personnel,
            Records Officers, PHC Administrators, and LGA Supervisors.
          </p>
        </div>

        <StaffAccountsWorkspace
          staff={staff}
          facilities={facilities}
          currentUserId={profile.id}
          isSystemAdmin={profile.allRoles.includes("system_admin")}
          initialFilter={
            params.status === "inactive" || params.status === "all" ? params.status : "active"
          }
        />
      </main>
    </div>
  );
}

export default function StaffAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <StaffAccountsPageContent searchParams={searchParams} />
    </Suspense>
  );
}
