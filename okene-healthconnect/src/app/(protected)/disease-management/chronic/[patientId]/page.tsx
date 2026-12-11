import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AlertTriangle, ArrowLeft, HeartPulse } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { ChronicTrendCharts } from "@/components/consultations/chronic-trend-charts";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { CLINICAL_CARE_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchChronicMonitoring } from "@/lib/consultations/api";

export const metadata: Metadata = {
  title: "Chronic Disease Longitudinal Monitoring",
};

type ParamsPromise = Promise<{ patientId: string }>;

async function ChronicMonitoringContent({ params }: { params: ParamsPromise }) {
  const { patientId } = await params;
  const profile = await requireRole(CLINICAL_CARE_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: `/disease-management/chronic/${patientId}`,
  });

  const data = await fetchChronicMonitoring(patientId);
  if (!data) notFound();

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="disease_management" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href={routes.diseaseManagement}
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-4 py-2 text-xs font-semibold text-ink hover:bg-soft hover:text-berry"
          >
            <ArrowLeft className="size-4" /> Back to Disease Registers
          </Link>
          <Link
            href={`/patients/${patientId}`}
            className="inline-flex items-center rounded-full bg-berry px-4 py-2 text-xs font-semibold text-white hover:bg-berry-dark"
          >
            Open Full Patient EHR
          </Link>
        </div>

        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3 py-1 text-xs font-bold text-berry">
            <HeartPulse className="size-3.5" /> Longitudinal Chronic Disease Monitoring
          </span>
          <h1 className="mt-3 text-2xl font-extrabold text-ink">{data.patient.full_name}</h1>
          <p className="mt-1 font-mono text-sm font-bold text-berry">
            {data.patient.patient_number} · {data.patient.ward || "Okene"} · DOB: {data.patient.date_of_birth}
          </p>
        </section>

        {data.preventive_alerts.length > 0 && (
          <section className="rounded-3xl border-2 border-amber-300 bg-amber-50/90 p-5 text-amber-950">
            <div className="flex items-center gap-2 text-sm font-extrabold">
              <AlertTriangle className="size-5 text-amber-700" />
              <h2>Clinician-Reviewed Preventive Follow-Up Recommendations ({data.preventive_alerts.length})</h2>
            </div>
            <ul className="mt-3 space-y-2 text-xs">
              {data.preventive_alerts.map((al) => (
                <li key={al.id} className="rounded-xl border border-amber-200 bg-white p-3">
                  <p className="font-bold text-ink">{al.title}</p>
                  <p className="mt-0.5 text-muted">{al.trigger_evidence}</p>
                  <p className="mt-1 font-semibold text-berry">{al.recommended_action}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <ChronicTrendCharts data={data} />

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
            <h2 className="text-base font-bold text-ink">Active Diagnoses &amp; Medication Adherence</h2>
            <ul className="mt-4 space-y-3 text-xs">
              {data.diagnoses.map((d) => (
                <li key={d.id} className="rounded-2xl border border-line bg-warm p-3.5">
                  <div className="flex items-center justify-between font-bold text-ink">
                    <span>
                      {d.title} {d.icd_code ? `(${d.icd_code})` : ""}
                    </span>
                    <span className="rounded-full bg-blush px-2.5 py-0.5 text-berry">{d.category_label}</span>
                  </div>
                  <p className="mt-1 text-muted">
                    Adherence: <strong className="text-ink capitalize">{d.medication_adherence || "Not logged"}</strong>
                    {d.next_review_date ? ` · Next review: ${d.next_review_date}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
            <h2 className="text-base font-bold text-ink">Weight &amp; BMI History ({data.weight_series.length})</h2>
            {data.weight_series.length === 0 ? (
              <p className="mt-3 text-xs text-muted">No anthropometric measurements recorded yet.</p>
            ) : (
              <ul className="mt-4 space-y-2 text-xs">
                {data.weight_series.map((w, idx) => (
                  <li key={idx} className="flex items-center justify-between rounded-xl border border-line bg-warm px-4 py-2.5">
                    <span className="font-semibold text-ink">{w.date}</span>
                    <span className="font-mono text-berry">
                      {w.weight_kg} kg{w.bmi ? ` · BMI ${w.bmi}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function ChronicMonitoringPage({ params }: { params: ParamsPromise }) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <ChronicMonitoringContent params={params} />
    </Suspense>
  );
}
