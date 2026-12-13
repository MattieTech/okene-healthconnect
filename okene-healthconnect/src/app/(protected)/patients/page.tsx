import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AlertOctagon, ArrowRight, FlaskConical, Search, Users } from "lucide-react";
import { QrLookupBar } from "@/components/patients/qr-lookup-bar";
import { WalkInRegisterPanel } from "@/components/patients/walkin-register-panel";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { routes } from "@/config/site";
import { PATIENT_REGISTRY_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchPatientDirectory } from "@/lib/patients/api";

export const metadata: Metadata = {
  title: "Patient Registry, QR Lookup & EHR",
};

type SearchParamsPromise = Promise<{
  q?: string;
  ward?: string;
  sex?: string;
  scope?: string;
}>;

async function PatientRegistryWorkspace({ searchParams }: { searchParams: SearchParamsPromise }) {
  const [profile, params] = await Promise.all([
    requireRole(PATIENT_REGISTRY_ROLES, {
      loginRedirect: routes.staffLogin,
      attemptedPath: routes.patients,
    }),
    searchParams,
  ]);

  const q = typeof params.q === "string" ? params.q : "";
  const ward = typeof params.ward === "string" ? params.ward : "";
  const sex = typeof params.sex === "string" ? params.sex : "";
  const scope = typeof params.scope === "string" ? params.scope : "facility";

  const directory = await fetchPatientDirectory({ q, ward, sex, scope });
  const canRegister = profile.permissions.includes("patients:register");
  const canRecordClinical = profile.permissions.includes("patients:read_clinical");

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="patients" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div data-tour="patients-workspace" className="space-y-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
              <Users className="size-3.5" aria-hidden="true" />
              Patient Registry &amp; Health Records
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
              Patient Registration, QR Lookup &amp; Health Records
            </h1>
            <p className="mt-1.5 text-sm text-muted">
              Search patients at {profile.facilityName ?? "Okene LGA PHCs"}, scan opaque QR patient cards, or issue new{" "}
              <code className="font-mono text-berry">OKN-PHC-YYYY-NNNNNN</code> digital cards.
            </p>
          </div>

          {/* Instant QR Card Scanner Lookup */}
          <QrLookupBar />
        </div>

        {/* Staff-Assisted Walk-In Registration (Records Officer, Nurse/Midwife, Clinician) */}
        {canRegister && <WalkInRegisterPanel canRecordClinical={canRecordClinical} />}

        {/* Search & Filter Directory */}
        <section className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7">
          <form method="GET" action={routes.patients} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
            <div className="sm:col-span-5">
              <label htmlFor="pat-q" className="sr-only">
                Search by OKN-PHC ID, name, or phone
              </label>
              <input
                id="pat-q"
                name="q"
                defaultValue={q}
                placeholder="Search OKN-PHC-2026-..., name, or phone"
                className="h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-3">
              <label htmlFor="pat-ward" className="sr-only">
                Filter by Okene Ward
              </label>
              <input
                id="pat-ward"
                name="ward"
                defaultValue={ward}
                placeholder="Filter ward (e.g. Agassa)"
                className="h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="pat-scope" className="sr-only">
                Facility scope
              </label>
              <select
                id="pat-scope"
                name="scope"
                defaultValue={scope}
                className="h-11 w-full rounded-xl border border-line bg-warm px-3 text-xs font-semibold text-ink focus:border-accent focus:bg-white focus:outline-none"
              >
                <option value="facility">My PHC Facility</option>
                <option value="lga_lookup">Okene LGA Cross-PHC</option>
              </select>
            </div>

            <div className="flex gap-2 sm:col-span-2">
              <button
                type="submit"
                className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl bg-berry px-4 text-sm font-semibold text-white transition-colors hover:bg-berry-dark"
              >
                <Search className="size-4" aria-hidden="true" />
                Search
              </button>
            </div>
          </form>

          {directory.error && (
            <p className="mt-4 rounded-xl bg-soft p-3 text-xs font-semibold text-berry">{directory.error}</p>
          )}

          <div className="mt-6 flex items-center justify-between text-xs text-muted">
            <span>Showing {directory.count} active patient record(s)</span>
            {(q || ward) && (
              <Link href={routes.patients} className="font-semibold text-berry hover:underline">
                Clear filters
              </Link>
            )}
          </div>

          {directory.results.length === 0 ? (
            <div className="mt-6 rounded-2xl border border-line bg-warm p-8 text-center">
              <p className="text-sm font-bold text-ink">No matching patient records found</p>
              <p className="mt-1 text-xs text-muted">
                Adjust your search filter, switch scope to Okene LGA Cross-PHC when searching an external card, or
                register a new walk-in patient above.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line">
              {directory.results.map((pat) => (
                <div
                  key={pat.id}
                  className="flex flex-col gap-3 bg-white p-4 transition-colors hover:bg-warm sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-berry">{pat.patient_number}</span>
                      {pat.is_vulnerable_priority && (
                        <span className="rounded-full bg-blush px-2.5 py-0.5 text-[0.68rem] font-bold text-berry">
                          Priority Care
                        </span>
                      )}
                      {typeof pat.active_allergy_count === "number" && pat.active_allergy_count > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2.5 py-0.5 text-[0.68rem] font-bold text-berry">
                          <AlertOctagon className="size-3" /> {pat.active_allergy_count} Allergy Alert
                        </span>
                      )}
                      {pat.is_synthetic_demo && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[0.65rem] font-semibold text-amber-800">
                          <FlaskConical className="size-2.5" /> DEMO
                        </span>
                      )}
                    </div>

                    <p className="mt-1 text-base font-bold text-ink">{pat.full_name}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {pat.age_years} yrs ({pat.date_of_birth}) ·{" "}
                      <span className="capitalize">{pat.sex}</span> · {pat.ward || "Okene"} ·{" "}
                      {pat.phone || "No phone"} · {pat.primary_facility_name}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/patients/${pat.id}`}
                      className="inline-flex h-10 items-center gap-1.5 rounded-full border border-line bg-warm px-4 text-xs font-semibold text-berry transition-colors hover:border-accent/40 hover:bg-soft"
                    >
                      Open Record &amp; QR Card <ArrowRight className="size-3.5" />
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default function PatientsDirectoryPage({ searchParams }: { searchParams: SearchParamsPromise }) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <PatientRegistryWorkspace searchParams={searchParams} />
    </Suspense>
  );
}
