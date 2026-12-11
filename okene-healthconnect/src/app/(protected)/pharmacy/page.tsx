import type { Metadata } from "next";
import { Suspense } from "react";
import { Pill } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { PharmacyWorkspace } from "@/components/pharmacy/pharmacy-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { PHARMACY_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchPharmacyWorkspaceData } from "@/lib/pharmacy/api";

export const metadata: Metadata = {
  title: "Pharmacy, FEFO Dispensing & Inventory",
};

async function PharmacyPageContent() {
  const profile = await requireRole(PHARMACY_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.pharmacy,
  });

  const data = await fetchPharmacyWorkspaceData();

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="pharmacy" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Pill className="size-3.5" aria-hidden="true" />
            Module F · Pharmacy &amp; Predictive Drug Inventory
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Pharmacy Dispensing &amp; Essential Medicines Management
          </h1>
          <p className="mt-1 text-sm text-muted">
            Process prescriptions using First-Expired, First-Out (FEFO) batch selection, monitor expiry dates, authorise
            adjustments, and review predictive stock-out estimates.
          </p>
        </div>

        <PharmacyWorkspace
          drugs={data.drugs}
          suppliers={data.suppliers}
          batches={data.batches}
          prescriptions={data.prescriptions}
          report={data.report}
          canDispense={profile.permissions.includes("pharmacy:dispense")}
          canManageInventory={profile.permissions.includes("pharmacy:inventory")}
          canAuthoriseAdjustment={profile.permissions.includes("pharmacy:authorise_adjustment")}
        />
      </main>
    </div>
  );
}

export default function PharmacyPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <PharmacyPageContent />
    </Suspense>
  );
}
