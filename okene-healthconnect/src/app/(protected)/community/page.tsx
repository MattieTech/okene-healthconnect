import type { Metadata } from "next";
import { Suspense } from "react";
import { Home } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { CommunityWorkspace } from "@/components/community/community-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { COMMUNITY_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchHouseholds, fetchHouseholdVisits, fetchOutreaches } from "@/lib/community_notifications/api";

export const metadata: Metadata = {
  title: "Community Health & Household Outreach",
};

async function CommunityPageContent() {
  const profile = await requireRole(COMMUNITY_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.community,
  });

  const canRegisterHousehold =
    profile.role === "chw" ||
    profile.role === "nurse_midwife" ||
    profile.role === "records_officer" ||
    profile.role === "phc_admin";
  const canLogOutreachOrVisit =
    profile.role === "chw" || profile.role === "nurse_midwife" || profile.role === "phc_admin";

  const [households, outreaches, visits] = await Promise.all([
    fetchHouseholds(),
    fetchOutreaches(),
    fetchHouseholdVisits(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="community" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Home className="size-3.5" aria-hidden="true" />
            Module I · Community Health &amp; Household Outreach
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Household Registry, CHW Visits &amp; Outreach Campaigns
          </h1>
          <p className="mt-1 text-sm text-muted">
            Register Okene LGA households, track ITN mosquito net coverage, log Community Health Worker home visits,
            and coordinate mobile outreach clinics and screenings.
          </p>
        </div>

        <CommunityWorkspace
          households={households}
          outreaches={outreaches}
          visits={visits}
          canRegisterHousehold={canRegisterHousehold}
          canLogOutreachOrVisit={canLogOutreachOrVisit}
        />
      </main>
    </div>
  );
}

export default function CommunityPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <CommunityPageContent />
    </Suspense>
  );
}
