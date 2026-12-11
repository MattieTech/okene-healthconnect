import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Activity, AlertTriangle, ArrowRight, ShieldCheck } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { DISEASE_REGISTER_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchDiseaseRegister } from "@/lib/consultations/api";

export const metadata: Metadata = {
  title: "Disease Management Registers & Surveillance",
};

const CATEGORIES = [
  { code: "", label: "All Conditions" },
  { code: "malaria", label: "Malaria" },
  { code: "hypertension", label: "Hypertension" },
  { code: "diabetes", label: "Diabetes Mellitus" },
  { code: "tuberculosis", label: "Tuberculosis" },
  { code: "respiratory_infection", label: "Respiratory Infections" },
  { code: "diarrhoeal_disease", label: "Diarrhoeal Diseases" },
  { code: "hiv_related", label: "HIV/AIDS (Restricted)" },
] as const;

type SearchParamsPromise = Promise<{ category?: string; overdue_only?: string; adherence?: string }>;

async function DiseaseRegisterContent({ searchParams }: { searchParams: SearchParamsPromise }) {
  const [profile, params] = await Promise.all([
    requireRole(DISEASE_REGISTER_ROLES, {
      loginRedirect: routes.staffLogin,
      attemptedPath: routes.diseaseManagement,
    }),
    searchParams,
  ]);

  const category = typeof params.category === "string" ? params.category : "";
  const overdueOnly = params.overdue_only === "1";
  const adherence = typeof params.adherence === "string" ? params.adherence : "";

  const register = await fetchDiseaseRegister({
    category: category || undefined,
    overdue_only: overdueOnly,
    adherence: adherence || undefined,
  });

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="disease_management" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Activity className="size-3.5" aria-hidden="true" />
            Module E · Communicable &amp; Chronic Disease Management
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Disease Registers &amp; Chronic Patient Monitoring
          </h1>
          <p className="mt-1 text-sm text-muted">
            Monitor Malaria, Tuberculosis, Hypertension, Diabetes, Respiratory and Diarrhoeal conditions with
            medication adherence and overdue follow-up alerts.
          </p>
        </div>

        {/* Category Counts */}
        {register && (
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {register.category_counts.map((c) => (
              <Link
                key={c.disease_category}
                href={`${routes.diseaseManagement}?category=${encodeURIComponent(c.disease_category)}`}
                className="rounded-2xl border border-line bg-white p-4 shadow-soft transition-colors hover:border-accent/40"
              >
                <p className="text-xs font-bold text-muted uppercase">{c.disease_category.replace(/_/g, " ")}</p>
                <p className="mt-1.5 text-2xl font-extrabold text-berry">{c.total}</p>
              </Link>
            ))}
          </section>
        )}

        {/* Filter Bar */}
        <section className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <form method="GET" action={routes.diseaseManagement} className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <select name="category" defaultValue={category} className="h-10 rounded-xl border border-line bg-warm px-3 text-xs font-semibold">
              {CATEGORIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <select name="adherence" defaultValue={adherence} className="h-10 rounded-xl border border-line bg-warm px-3 text-xs font-semibold">
              <option value="">All Adherence Levels</option>
              <option value="good">Good Adherence</option>
              <option value="fair">Fair Adherence</option>
              <option value="poor">Poor Adherence</option>
            </select>
            <label className="inline-flex h-10 items-center gap-2 rounded-xl border border-line bg-warm px-3 text-xs font-semibold text-ink">
              <input type="checkbox" name="overdue_only" value="1" defaultChecked={overdueOnly} className="size-4 accent-berry" />
              Overdue Clinical Review Only
            </label>
            <button type="submit" className="h-10 cursor-pointer rounded-xl bg-berry px-4 text-xs font-semibold text-white hover:bg-berry-dark">
              Apply Register Filter
            </button>
          </form>

          {register?.deidentified_mode ? (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-line bg-soft p-5 text-xs text-ink">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-berry" />
              <div>
                <p className="font-bold">De-Identified LGA Surveillance Mode Active</p>
                <p className="mt-1 text-muted">
                  Your role views aggregated Okene LGA disease counts ({register.total_cases} matching case(s) across
                  configured categories) without exposing patient-identifiable records.
                </p>
              </div>
            </div>
          ) : !register || register.results.length === 0 ? (
            <p className="mt-6 rounded-2xl bg-warm p-6 text-center text-xs text-muted">
              No matching disease register records found for the selected filters.
            </p>
          ) : (
            <div className="mt-5 divide-y divide-line overflow-hidden rounded-2xl border border-line">
              {register.results.map((diag) => (
                <div key={diag.id} className="flex flex-col gap-3 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-blush px-2.5 py-0.5 text-[0.68rem] font-bold text-berry">
                        {diag.category_label}
                      </span>
                      {diag.icd_code && (
                        <span className="font-mono text-xs font-semibold text-muted">{diag.icd_code}</span>
                      )}
                      {diag.is_review_overdue && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-[0.68rem] font-bold text-amber-900">
                          <AlertTriangle className="size-3" /> Overdue Review
                        </span>
                      )}
                      {diag.medication_adherence && (
                        <span className="rounded-full bg-warm px-2.5 py-0.5 text-[0.68rem] font-semibold text-ink capitalize">
                          Adherence: {diag.medication_adherence}
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm font-bold text-ink">
                      {diag.patient_name} ({diag.patient_number}) — {diag.title}
                    </p>
                    <p className="text-xs text-muted">
                      {diag.facility_name} · Diagnosed by {diag.diagnosed_by_name}
                      {diag.next_review_date ? ` · Next review: ${diag.next_review_date}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/disease-management/chronic/${diag.patient}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-soft px-4 text-xs font-bold text-berry hover:bg-blush"
                    >
                      Chronic Trends <ArrowRight className="size-3.5" />
                    </Link>
                    <Link
                      href={`/patients/${diag.patient}`}
                      className="inline-flex h-9 items-center rounded-full border border-line bg-warm px-4 text-xs font-semibold text-ink hover:bg-soft"
                    >
                      Full EHR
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

export default function DiseaseManagementPage({ searchParams }: { searchParams: SearchParamsPromise }) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <DiseaseRegisterContent searchParams={searchParams} />
    </Suspense>
  );
}
