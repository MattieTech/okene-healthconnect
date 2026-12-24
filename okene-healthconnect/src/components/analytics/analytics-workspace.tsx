"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import {
  Activity,
  BarChart3,
  BrainCircuit,
  CheckCircle2,
  Download,
  Play,
  ShieldCheck,
  SlidersHorizontal,
} from "lucide-react";
import {
  createFollowUpAction,
  evaluateRulesAction,
  reviewAlertAction,
  updateFollowUpAction,
  updateRuleConfigAction,
} from "@/lib/analytics/actions";
import type {
  FollowUpTaskItem,
  FollowUpTasksResponse,
  MlReadinessResponse,
  OperationalReportResponse,
  PreventiveAlertItem,
  PreventiveAlertsResponse,
  RecommendationRuleItem,
} from "@/lib/analytics/types";
import type { PatientListItem } from "@/lib/patients/types";

type AnalyticsWorkspaceProps = {
  rules: RecommendationRuleItem[];
  alerts: PreventiveAlertsResponse | null;
  mlReadiness: MlReadinessResponse | null;
  report: OperationalReportResponse | null;
  followUps: FollowUpTasksResponse | null;
  patients: PatientListItem[];
  activePeriod: "daily" | "weekly" | "monthly" | "quarterly";
  initialTab?: "ai" | "followups" | "stock" | "nhmis";
  canConfigureRules: boolean;
  canEvaluateOrReview: boolean;
};

function AlertReviewCard({
  item,
  canEvaluateOrReview,
}: {
  item: PreventiveAlertItem;
  canEvaluateOrReview: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(reviewAlertAction, { status: "idle" });

  return (
    <article className="glass-panel rounded-2xl p-4 text-xs">
      <ActionToastFeedback state={state} successTitle="Alert Reviewed" />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                item.severity === "critical" || item.severity === "high"
                  ? "bg-rose-100 text-rose-700"
                  : "bg-blush text-berry"
              }`}
            >
              {item.severity}
            </span>
            <h3 className="text-sm font-bold text-ink">{item.title}</h3>
            <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[11px]">
              {item.status_label}
            </span>
          </div>
          <p className="mt-1 text-muted">
            Rule: {item.rule_name} · Patient: {item.patient_name} ({item.patient_number})
          </p>
          <p className="mt-1.5 text-ink">
            <span className="font-semibold">Evidence:</span> {item.trigger_evidence}
          </p>
          <p className="mt-1 text-berry">
            <span className="font-semibold">Clinical Support Prompt:</span> {item.recommended_action}
          </p>
          {item.reviewed_by_name && (
            <p className="mt-1 text-emerald-800">
              Reviewed by {item.reviewed_by_name}
              {item.review_notes ? ` — "${item.review_notes}"` : ""}
            </p>
          )}
        </div>

        {canEvaluateOrReview && item.status === "open" && (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="h-8 rounded-full border border-line bg-white px-3 text-xs font-semibold text-berry hover:bg-blush"
          >
            {open ? "Close" : "Review Alert"}
          </button>
        )}
      </div>

      {open && (
        <form action={action} className="mt-3 space-y-2 rounded-2xl border border-line bg-white p-3">
          <input type="hidden" name="alert_id" value={item.id} />
          {state.status !== "idle" && state.message && (
            <p className="text-xs font-semibold text-berry">{state.message}</p>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <select name="status" defaultValue="reviewed_actioned" className="h-9 rounded-xl border border-line px-3">
              <option value="reviewed_actioned">Reviewed &amp; Actioned</option>
              <option value="assigned_followup">Assign CHW Follow-Up Task</option>
              <option value="dismissed_clinician">Dismiss (Clinician Override)</option>
            </select>
            <input
              name="review_notes"
              placeholder="Clinician review notes..."
              className="h-9 rounded-xl border border-line px-3"
            />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={pending} className="h-8 rounded-full bg-berry px-4 font-bold text-white">
              {pending ? "Saving..." : "Submit Review"}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

const THRESHOLD_LABELS: Record<string, { label: string; unit: string }> = {
  missed_threshold: { label: "Missed visits before alert", unit: "visits" },
  grace_days: { label: "Grace period after due date", unit: "days" },
  systolic_min: { label: "High Systolic BP (top number)", unit: "mmHg" },
  diastolic_min: { label: "High Diastolic BP (bottom number)", unit: "mmHg" },
  days_to_stockout_warning: { label: "Warning days before stock runs out", unit: "days" },
};

function formatThresholdLabel(key: string): { label: string; unit: string } {
  if (THRESHOLD_LABELS[key]) return THRESHOLD_LABELS[key];
  const readable = key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
  return { label: readable, unit: "" };
}

function RuleConfigRow({ rule }: { rule: RecommendationRuleItem }) {
  const [state, action, pending] = useActionState(updateRuleConfigAction, { status: "idle" });
  const [values, setValues] = useState<Record<string, number | string | boolean>>(() => ({
    ...rule.threshold_config,
  }));

  const entries = Object.entries(values);

  return (
    <form action={action} className="glass-panel rounded-2xl p-4 text-xs">
      <ActionToastFeedback state={state} successTitle="Rule Updated" />
      <input type="hidden" name="rule_code" value={rule.code} />
      <input type="hidden" name="threshold_json" value={JSON.stringify(values)} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="text-sm font-bold text-ink">{rule.name}</span>
          <p className="mt-0.5 text-muted">
            {rule.category_label} · Approved by: {rule.approved_by_role}
          </p>
        </div>
        <label className="flex items-center gap-1.5 font-semibold text-ink">
          <input type="checkbox" name="is_active" defaultChecked={rule.is_active} className="size-4 accent-berry" />
          Active
        </label>
      </div>

      {state.status !== "idle" && state.message && (
        <p className={`mt-2 font-semibold ${state.status === "error" ? "text-rose-700" : "text-emerald-700"}`}>
          {state.message}
        </p>
      )}

      <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {entries.map(([key, val]) => {
          const meta = formatThresholdLabel(key);
          return (
            <label key={key} className="block">
              <span className="block text-[11px] font-semibold text-muted">{meta.label}</span>
              <div className="mt-1 flex items-center gap-1.5">
                <input
                  type="number"
                  value={typeof val === "boolean" ? (val ? 1 : 0) : val}
                  onChange={(e) => {
                    const num = e.target.value === "" ? "" : Number(e.target.value);
                    setValues((prev) => ({ ...prev, [key]: num }));
                  }}
                  className="h-9 w-full rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink focus:border-berry focus:outline-none"
                />
                {meta.unit && <span className="shrink-0 text-[11px] font-medium text-muted">{meta.unit}</span>}
              </div>
            </label>
          );
        })}

        <label className="block">
          <span className="block text-[11px] font-semibold text-muted">Reviewed / Approved By</span>
          <input
            name="approved_by_role"
            defaultValue={rule.approved_by_role}
            className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink focus:border-berry focus:outline-none"
          />
        </label>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={pending}
            className="h-9 w-full cursor-pointer rounded-full border border-line bg-white px-4 font-bold text-berry transition-colors hover:bg-blush sm:w-auto"
          >
            {pending ? "Saving…" : "Save Settings"}
          </button>
        </div>
      </div>
    </form>
  );
}

function FollowUpTaskRow({
  task,
  canManage,
}: {
  task: FollowUpTaskItem;
  canManage: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(updateFollowUpAction, { status: "idle" });

  return (
    <article className="glass-panel rounded-2xl p-4 text-xs">
      <ActionToastFeedback state={state} successTitle="Alert Reviewed" />
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                task.is_overdue
                  ? "bg-rose-100 text-rose-700"
                  : task.priority === "high"
                    ? "bg-amber-100 text-amber-800"
                    : "bg-blush text-berry"
              }`}
            >
              {task.is_overdue ? "OVERDUE" : task.priority}
            </span>
            <h3 className="text-sm font-bold text-ink">
              {task.patient_name} ({task.patient_number})
            </h3>
            <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[11px]">
              {task.status_label}
            </span>
          </div>
          <p className="mt-1 text-muted">
            {task.task_type_label} · Due: <span className="font-semibold text-ink">{task.due_date}</span> · Assigned:{" "}
            {task.assigned_to_name}
          </p>
          <p className="mt-1 text-ink">{task.reason}</p>
          {task.outcome_notes && (
            <p className="mt-1 text-emerald-800">
              <span className="font-semibold">Outcome:</span> {task.outcome_notes}
            </p>
          )}
        </div>

        {canManage && task.status !== "completed" && (
          <button
            type="button"
            onClick={() => setOpen((prev) => !prev)}
            className="h-8 rounded-full border border-line bg-white px-3 text-xs font-semibold text-berry hover:bg-blush"
          >
            {open ? "Close" : "Manage Task"}
          </button>
        )}
      </div>

      {open && (
        <form action={action} className="mt-3 space-y-2 rounded-2xl border border-line bg-white p-3">
          <input type="hidden" name="followup_id" value={task.id} />
          {state.status !== "idle" && state.message && (
            <p className="text-xs font-semibold text-berry">{state.message}</p>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            <select name="status" defaultValue={task.status} className="h-9 rounded-xl border border-line px-3">
              <option value="pending">Pending</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
              <option value="unreachable">Patient Unreachable</option>
            </select>
            <input
              type="date"
              name="due_date"
              defaultValue={task.due_date}
              className="h-9 rounded-xl border border-line px-3"
            />
            <label className="inline-flex h-9 items-center gap-2 rounded-xl border border-line px-3 text-xs font-semibold">
              <input type="checkbox" name="escalate" value="1" className="accent-berry" />
              Escalate to Clinician
            </label>
          </div>
          <input
            name="outcome_notes"
            defaultValue={task.outcome_notes}
            placeholder="Record follow-up outcome, medication adherence, or rescheduling notes..."
            className="h-9 w-full rounded-xl border border-line px-3"
          />
          <div className="flex justify-end">
            <button type="submit" disabled={pending} className="h-8 rounded-full bg-berry px-4 font-bold text-white">
              {pending ? "Saving..." : "Save Follow-Up"}
            </button>
          </div>
        </form>
      )}
    </article>
  );
}

export function AnalyticsWorkspace({
  rules,
  alerts,
  mlReadiness,
  report,
  followUps,
  patients,
  activePeriod,
  initialTab = "nhmis",
  canConfigureRules,
  canEvaluateOrReview,
}: AnalyticsWorkspaceProps) {
  const [tab, setTab] = useState<"ai" | "followups" | "stock" | "nhmis">(initialTab);
  const [evalState, evalAction, evalPending] = useActionState(evaluateRulesAction, { status: "idle" });
  const [createFuState, createFuAction, createFuPending] = useActionState(createFollowUpAction, { status: "idle" });

  function safeCsvCell(raw: string | number): string {
    const s = String(raw).replace(/"/g, '""');
    const guarded = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
    return `"${guarded}"`;
  }

  function downloadCsvClient() {
    if (!report) return;
    const header = "NHMIS Code,Indicator,Period,Start Date,End Date,Value\n";
    const rows = report.nhmis_rows
      .map(
        (r) =>
          `${safeCsvCell(r.code)},${safeCsvCell(r.indicator)},${safeCsvCell(report.period)},${safeCsvCell(report.start_date)},${safeCsvCell(report.end_date)},${r.value}`,
      )
      .join("\n");
    const blob = new Blob([header + rows], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `okene-nhmis-${report.period}-${report.end_date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div data-tour="analytics-workspace" className="space-y-6">
      <ActionToastFeedback state={evalState} successTitle="Rule Sweep Complete" />
      <ActionToastFeedback state={createFuState} successTitle="Follow-Up Created" />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("nhmis")}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold ${
            tab === "nhmis" ? "bg-berry text-white" : "border border-line bg-white text-ink hover:bg-soft"
          }`}
        >
          <BarChart3 className="size-4" aria-hidden="true" />
          <span>Operational KPIs &amp; NHMIS Reports</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("ai")}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold ${
            tab === "ai" ? "bg-berry text-white" : "border border-line bg-white text-ink hover:bg-soft"
          }`}
        >
          <BrainCircuit className="size-4" aria-hidden="true" />
          <span>Preventive Alerts ({alerts?.open_count ?? 0} open)</span>
        </button>
        <button
          type="button"
          onClick={() => setTab("followups")}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold ${
            tab === "followups" ? "bg-berry text-white" : "border border-line bg-white text-ink hover:bg-soft"
          }`}
        >
          <CheckCircle2 className="size-4" aria-hidden="true" />
          <span>
            Follow-Up Queue ({followUps?.pending_count ?? 0} pending
            {followUps?.overdue_count ? `, ${followUps.overdue_count} overdue` : ""})
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab("stock")}
          className={`inline-flex h-10 items-center gap-2 rounded-full px-4 text-xs font-bold ${
            tab === "stock" ? "bg-berry text-white" : "border border-line bg-white text-ink hover:bg-soft"
          }`}
        >
          <Activity className="size-4" aria-hidden="true" />
          <span>Medicine Stock Forecast</span>
        </button>
      </div>

      {tab === "nhmis" && report && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-line bg-white p-5 shadow-xs">
            <div>
              <p className="text-xs font-semibold text-muted">
                Reporting Scope: <span className="font-bold text-ink">{report.scope}</span> ({report.start_date} to{" "}
                {report.end_date})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {(["daily", "weekly", "monthly", "quarterly"] as const).map((p) => (
                <Link
                  key={p}
                  href={`/analytics?period=${p}`}
                  className={`inline-flex h-8 items-center rounded-full px-3 text-xs font-bold capitalize ${
                    activePeriod === p ? "bg-berry text-white" : "bg-soft text-muted hover:text-berry"
                  }`}
                >
                  {p}
                </Link>
              ))}
              <button
                type="button"
                onClick={downloadCsvClient}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 text-xs font-bold text-berry hover:bg-blush"
              >
                <Download className="size-3.5" aria-hidden="true" />
                <span>Export NHMIS CSV</span>
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
              <p className="text-xs font-semibold text-muted">Average Waiting Time</p>
              <p className="mt-2 text-3xl font-extrabold text-berry">{report.summary.average_waiting_minutes} min</p>
            </div>
            <Link
              href="/consultations"
              className="rounded-3xl border border-line bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40"
            >
              <p className="text-xs font-semibold text-muted">Consultations Completed</p>
              <p className="mt-2 text-3xl font-extrabold text-ink">{report.summary.consultations_count}</p>
              <p className="mt-1 text-[11px] font-semibold text-berry">Open consultations →</p>
            </Link>
            <Link
              href="/child-health"
              className="rounded-3xl border border-line bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40"
            >
              <p className="text-xs font-semibold text-muted">NPI Vaccines Administered</p>
              <p className="mt-2 text-3xl font-extrabold text-emerald-700">
                {report.summary.immunisations_administered}
              </p>
              <p className="mt-1 text-[11px] font-semibold text-berry">Open child health →</p>
            </Link>
            <button
              type="button"
              onClick={() => setTab("stock")}
              className="cursor-pointer rounded-3xl border border-line bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40"
            >
              <p className="text-xs font-semibold text-muted">Low-Stock Medicine Batches</p>
              <p className="mt-2 text-3xl font-extrabold text-rose-600">{report.summary.low_stock_batches}</p>
              <p className="mt-1 text-[11px] font-semibold text-berry">View stock forecast →</p>
            </button>
          </div>

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">NHMIS Summary Indicators ({report.period})</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 pr-4 font-semibold">Code</th>
                    <th className="py-2 pr-4 font-semibold">Indicator</th>
                    <th className="py-2 font-semibold text-right">Value</th>
                  </tr>
                </thead>
                <tbody>
                  {report.nhmis_rows.map((row) => (
                    <tr key={row.code} className="border-b border-line/60 last:border-0">
                      <td className="py-2.5 pr-4 font-mono font-bold text-berry">{row.code}</td>
                      <td className="py-2.5 pr-4 text-ink">{row.indicator}</td>
                      <td className="py-2.5 font-extrabold text-ink text-right">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {report.facility_breakdown.length > 0 && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-ink">Okene LGA Multi-Facility Performance Breakdown</h2>
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="py-2 pr-4 font-semibold">Facility</th>
                      <th className="py-2 pr-4 font-semibold">Ward</th>
                      <th className="py-2 pr-4 font-semibold text-right">Patients</th>
                      <th className="py-2 pr-4 font-semibold text-right">Appointments</th>
                      <th className="py-2 pr-4 font-semibold text-right">Consultations</th>
                      <th className="py-2 font-semibold text-right">Low Stock</th>
                    </tr>
                  </thead>
                  <tbody>
                    {report.facility_breakdown.map((f) => (
                      <tr key={f.facility_id} className="border-b border-line/60 last:border-0">
                        <td className="py-2.5 pr-4 font-bold text-ink">{f.facility_name}</td>
                        <td className="py-2.5 pr-4 text-muted">{f.ward}</td>
                        <td className="py-2.5 pr-4 text-right font-semibold">{f.patients_count}</td>
                        <td className="py-2.5 pr-4 text-right font-semibold">{f.appointments_period}</td>
                        <td className="py-2.5 pr-4 text-right font-semibold">{f.consultations_period}</td>
                        <td className="py-2.5 text-right font-bold text-rose-600">{f.low_stock_batches}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "ai" && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-berry" aria-hidden="true" />
                <div className="text-xs">
                  <p className="font-bold text-ink">
                    Automatic Patient Care Alerts (For Doctor &amp; Nurse Review)
                  </p>
                  <p className="text-muted">
                    Highlights patients who need attention (high blood pressure in pregnancy or hypertension, missed
                    clinic visits, overdue child vaccinations, or low medicine stock). Always reviewed by a clinician.
                  </p>
                </div>
              </div>
              {canEvaluateOrReview && !alerts?.deidentified_mode && (
                <form action={evalAction}>
                  <button
                    type="submit"
                    disabled={evalPending}
                    className="inline-flex h-9 items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white"
                  >
                    <Play className="size-3.5" aria-hidden="true" />
                    <span>{evalPending ? "Checking..." : "Check for New Alerts"}</span>
                  </button>
                </form>
              )}
            </div>
            {evalState.status !== "idle" && evalState.message && (
              <p className="mt-3 text-xs font-semibold text-emerald-700">{evalState.message}</p>
            )}
          </div>

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">
              Preventive Alerts ({alerts?.open_count ?? 0} Open · {alerts?.reviewed_count ?? 0} Reviewed)
            </h2>
            {alerts?.deidentified_mode ? (
              <p className="mt-3 text-xs text-muted">
                LGA Supervisor de-identified view: aggregate open/reviewed counts displayed without patient PII.
              </p>
            ) : !alerts || alerts.results.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No preventive alerts queued. Run a preventive sweep above.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {alerts.results.map((a) => (
                  <AlertReviewCard key={a.id} item={a} canEvaluateOrReview={canEvaluateOrReview} />
                ))}
              </div>
            )}
          </section>

          {canConfigureRules && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="size-5 text-berry" aria-hidden="true" />
                <h2 className="text-base font-bold text-ink">Alert Settings (Clinical Thresholds)</h2>
              </div>
              <div className="mt-4 space-y-3">
                {rules.map((r) => (
                  <RuleConfigRow key={r.code} rule={r} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === "followups" && (
        <div className="space-y-6">
          {canEvaluateOrReview && patients.length > 0 && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <h2 className="text-base font-bold text-ink">Schedule Patient Follow-Up Reminder</h2>
              <form action={createFuAction} className="mt-4 space-y-3">
                {createFuState.status !== "idle" && createFuState.message && (
                  <p className="text-xs font-semibold text-berry">{createFuState.message}</p>
                )}
                <div className="grid gap-3 sm:grid-cols-4">
                  <select name="patient_id" required defaultValue="" className="h-10 rounded-xl border border-line bg-warm px-3 text-xs">
                    <option value="" disabled>
                      Select patient...
                    </option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.full_name} ({p.patient_number})
                      </option>
                    ))}
                  </select>
                  <select name="task_type" defaultValue="chronic_disease_review" className="h-10 rounded-xl border border-line bg-warm px-3 text-xs">
                    <option value="chronic_disease_review">Chronic Disease / Medication Adherence</option>
                    <option value="immunisation_defaulter">Immunisation Defaulter Follow-Up</option>
                    <option value="missed_anc">Missed Antenatal Appointment</option>
                    <option value="missed_appointment">General Missed Appointment</option>
                    <option value="abnormal_lab_followup">Abnormal Lab Result Review</option>
                    <option value="referral_tracking">Referral Attendance Check</option>
                  </select>
                  <select name="priority" defaultValue="normal" className="h-10 rounded-xl border border-line bg-warm px-3 text-xs">
                    <option value="normal">Normal Priority</option>
                    <option value="high">High Priority</option>
                    <option value="low">Low Priority</option>
                  </select>
                  <input type="date" name="due_date" required className="h-10 rounded-xl border border-line bg-warm px-3 text-xs" />
                </div>
                <div className="flex flex-wrap gap-3">
                  <input
                    name="reason"
                    required
                    placeholder="Reason for follow-up or medication reminder..."
                    className="h-10 min-w-64 flex-1 rounded-xl border border-line bg-warm px-3 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={createFuPending}
                    className="h-10 rounded-full bg-berry px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
                  >
                    {createFuPending ? "Scheduling..." : "Schedule & Notify Patient"}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">Active &amp; Completed Follow-Up Tasks</h2>
            {!followUps || followUps.results.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No follow-up tasks scheduled yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {followUps.results.map((task) => (
                  <FollowUpTaskRow key={task.id} task={task} canManage={canEvaluateOrReview} />
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === "stock" && mlReadiness && (
        <div className="space-y-6">
          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-ink">{mlReadiness.ml_gate.model_name}</h2>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ${
                  mlReadiness.ml_gate.ml_active
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-amber-50 text-amber-800"
                }`}
              >
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                {mlReadiness.ml_gate.mode === "scikit_learn_calibrated"
                  ? "Predictive Model Active"
                  : "Clinical Rules Active"}
              </span>
            </div>
            <p className="mt-2 text-xs text-muted">{mlReadiness.ml_gate.governance_note}</p>
            <p className="mt-2 text-xs font-semibold text-ink">
              Labelled Cohort Size: {mlReadiness.ml_gate.labelled_samples_available} /{" "}
              {mlReadiness.ml_gate.minimum_samples_required} minimum required samples
            </p>
            {mlReadiness.ml_gate.evaluation_metrics && (
              <div className="mt-4">
                <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
                  Validation Metrics ({String(mlReadiness.ml_gate.evaluation_metrics.cohort_type ?? "benchmark")})
                </p>
                <div className="mt-2 grid gap-2 sm:grid-cols-4 lg:grid-cols-8">
                  {[
                    { k: "accuracy", label: "Accuracy" },
                    { k: "precision", label: "Precision" },
                    { k: "recall", label: "Recall" },
                    { k: "f1_score", label: "F1-Score" },
                    { k: "roc_auc", label: "ROC-AUC" },
                    { k: "brier_calibration", label: "Brier Cal." },
                    { k: "false_positive_rate", label: "FP Rate" },
                    { k: "false_negative_rate", label: "FN Rate" },
                  ].map((m) => (
                    <div key={m.k} className="rounded-xl border border-line bg-soft/60 p-2.5 text-center">
                      <p className="text-[10px] font-semibold text-muted">{m.label}</p>
                      <p className="mt-0.5 text-sm font-extrabold text-berry">
                        {mlReadiness.ml_gate.evaluation_metrics?.[m.k] ?? "—"}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">
              Predictive Drug Stock-Out Monitor (30-Day Rolling Consumption)
            </h2>
            {mlReadiness.predictive_stock_alerts.length === 0 ? (
              <p className="mt-3 text-sm text-muted">No essential medicines are projected to stock out within 14 days.</p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {mlReadiness.predictive_stock_alerts.map((s) => (
                  <div
                    key={`${s.drug_name}-${s.batch_number}`}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-warm/60 p-3.5 text-xs"
                  >
                    <div>
                      <p className="font-bold text-ink">
                        {s.drug_name} <span className="font-normal text-muted">(Batch {s.batch_number})</span>
                      </p>
                      <p className="text-muted">
                        {s.facility_name} · On hand: {s.quantity_on_hand} units · Average daily use:{" "}
                        {s.daily_consumption_rate} units/day
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                        s.risk_level === "critical" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {s.estimated_days_to_stockout !== null
                        ? `~${s.estimated_days_to_stockout} days left`
                        : "Below reorder threshold"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
