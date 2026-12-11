import type { Metadata } from "next";
import { Suspense } from "react";
import { Syringe } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { ChildHealthWorkspace } from "@/components/immunisation/child-health-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { CHILD_HEALTH_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchChildrenRegistry, fetchImmunisationDefaulters } from "@/lib/immunisation/api";

export const metadata: Metadata = {
  title: "Child Health, Growth & Immunisation Tracking",
};

async function ChildHealthPageContent() {
  const profile = await requireRole(CHILD_HEALTH_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.childHealth,
  });

  const [registry, defaulters] = await Promise.all([
    fetchChildrenRegistry(),
    fetchImmunisationDefaulters(),
  ]);

  const canWriteClinical = profile.permissions.includes("child_immunisation:write");
  const canSweepDefaulters = canWriteClinical || profile.role === "system_admin";
  const canResolveTasks = canWriteClinical || profile.permissions.includes("followups:write");
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="child_health" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Syringe className="size-3.5" aria-hidden="true" />
            Module D · Child Health, Nutrition &amp; NPI Immunisation
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Child Healthcare &amp; Immunisation Defaulter Tracking
          </h1>
          <p className="mt-1 text-sm text-muted">
            Register under-5 children with caregiver contacts, track WHO/MUAC growth, administer Nigerian NPI vaccines,
            and coordinate Community Health Worker defaulter follow-ups.
          </p>
        </div>

        <ChildHealthWorkspace
          registry={registry}
          defaulters={defaulters}
          canWriteClinical={canWriteClinical}
          canSweepDefaulters={canSweepDefaulters}
          canResolveTasks={canResolveTasks}
          todayIso={todayIso}
        />
      </main>
    </div>
  );
}

export default function ChildHealthPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <ChildHealthPageContent />
    </Suspense>
  );
}
