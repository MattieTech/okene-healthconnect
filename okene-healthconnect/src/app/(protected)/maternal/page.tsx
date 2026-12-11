import type { Metadata } from "next";
import { Suspense } from "react";
import { Baby } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { MaternalCareWorkspace } from "@/components/maternal/maternal-care-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { fetchFacilitiesAndServices } from "@/lib/appointments/api";
import { DISEASE_REGISTER_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchAncEpisodes, fetchFamilyPlanningRecords, fetchPostnatalVisits } from "@/lib/maternal/api";
import { fetchPatientDirectory } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Maternal, Antenatal & Family Planning Care",
};

async function MaternalPageContent() {
  const profile = await requireRole(DISEASE_REGISTER_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.maternalCare,
  });

  const [episodesData, postnatalVisits, fpData, femaleDir, catalog] = await Promise.all([
    fetchAncEpisodes(),
    fetchPostnatalVisits(),
    fetchFamilyPlanningRecords(),
    fetchPatientDirectory({ sex: "female", scope: "facility" }),
    fetchFacilitiesAndServices(),
  ]);

  const deliveryFacilities = catalog.facilities.filter((f) => f.has_delivery_services);
  const todayIso = new Date().toISOString().slice(0, 10);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="maternal" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Baby className="size-3.5" aria-hidden="true" />
            Module C · Maternal, Antenatal, Postnatal &amp; Family Planning
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Maternal &amp; Reproductive Healthcare
          </h1>
          <p className="mt-1 text-sm text-muted">
            Register pregnancies with Naegele EDD calculation, log ANC observations with clinician-governed risk flags,
            record facility deliveries, track postnatal visits, and manage confidential family planning.
          </p>
        </div>

        <MaternalCareWorkspace
          episodesData={episodesData}
          postnatalVisits={postnatalVisits}
          fpData={fpData}
          femalePatients={femaleDir.results}
          deliveryFacilities={deliveryFacilities}
          canWriteMaternal={profile.permissions.includes("maternal:write")}
          todayIso={todayIso}
        />
      </main>
    </div>
  );
}

export default function MaternalCarePage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <MaternalPageContent />
    </Suspense>
  );
}
