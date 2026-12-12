import type { Metadata } from "next";
import { Suspense } from "react";
import { BarChart3 } from "lucide-react";
import { AnalyticsWorkspace } from "@/components/analytics/analytics-workspace";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import {
  fetchFollowUpTasks,
  fetchMlReadiness,
  fetchOperationalReport,
  fetchPreventiveAlerts,
  fetchRecommendationRules,
} from "@/lib/analytics/api";
import { fetchPatientDirectory } from "@/lib/patients/api";
import { ANALYTICS_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Operational Analytics, NHMIS & Preventive AI",
};

type AnalyticsPageProps = {
  searchParams: Promise<{ period?: string }>;
};

async function AnalyticsPageContent({ searchParams }: AnalyticsPageProps) {
  const profile = await requireRole(ANALYTICS_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.analytics,
  });

  const sp = await searchParams;
  const rawPeriod = sp.period ?? "monthly";
  const period =
    rawPeriod === "daily" || rawPeriod === "weekly" || rawPeriod === "monthly" || rawPeriod === "quarterly"
      ? rawPeriod
      : "monthly";

  const canConfigureRules =
    profile.role === "clinician" || profile.role === "phc_admin" || profile.role === "system_admin";
  const canEvaluateOrReview =
    profile.role === "clinician" ||
    profile.role === "nurse_midwife" ||
    profile.role === "phc_admin" ||
    profile.role === "pharmacist";

  const [rules, alerts, mlReadiness, report, followUps, patientsRes] = await Promise.all([
    fetchRecommendationRules(),
    fetchPreventiveAlerts(),
    fetchMlReadiness(),
    fetchOperationalReport(period),
    fetchFollowUpTasks(),
    fetchPatientDirectory(),
  ]);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="analytics" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <BarChart3 className="size-3.5" aria-hidden="true" />
            Clinical Alerts, Stock Forecasts &amp; Facility Reports
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Operational Performance, NHMIS Reporting &amp; Preventive Decision Support
          </h1>
          <p className="mt-1 text-sm text-muted">
            Monitor Okene PHC waiting times and service delivery KPIs, export NHMIS CSV summaries, review clinician-governed
            preventive alerts, and inspect predictive stock-out estimates.
          </p>
        </div>

        <AnalyticsWorkspace
          rules={rules}
          alerts={alerts}
          mlReadiness={mlReadiness}
          report={report}
          followUps={followUps}
          patients={patientsRes?.results ?? []}
          activePeriod={period}
          canConfigureRules={canConfigureRules}
          canEvaluateOrReview={canEvaluateOrReview}
        />
      </main>
    </div>
  );
}

export default function AnalyticsPage(props: AnalyticsPageProps) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <AnalyticsPageContent {...props} />
    </Suspense>
  );
}
