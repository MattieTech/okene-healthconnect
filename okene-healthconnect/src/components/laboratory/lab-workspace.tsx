"use client";

import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { AlertTriangle, CheckCircle2, FlaskConical, Microscope, ShieldCheck } from "lucide-react";
import {
  createLabRequestAction,
  recordLabResultAction,
  updateLabStatusAction,
} from "@/lib/lab_referrals/actions";
import type { LabRequestItem, LabRequestsResponse } from "@/lib/lab_referrals/types";
import type { PatientListItem } from "@/lib/patients/types";

type LabWorkspaceProps = {
  data: LabRequestsResponse | null;
  patients: PatientListItem[];
  canRequestTests: boolean;
  canRecordResults: boolean;
  facilityHasLab: boolean;
};

function LabResultPanel({ item }: { item: LabRequestItem }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(recordLabResultAction, { status: "idle" });

  if (item.result) {
    return (
      <div
        className={`mt-3 rounded-2xl border p-3.5 text-xs ${
          item.result.is_abnormal
            ? "border-rose-300 bg-rose-50 text-rose-950"
            : "border-emerald-200 bg-emerald-50/70 text-emerald-950"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold">
            {item.result.is_abnormal ? (
              <>
                <AlertTriangle className="size-4 text-rose-600" aria-hidden="true" />
                <span>Abnormal Result Alert</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
                <span>Recorded Diagnostic Result</span>
              </>
            )}
          </div>
          <span className="text-[11px] opacity-80">
            By {item.result.recorded_by_name} · {new Date(item.result.recorded_at).toLocaleString()}
          </span>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <div>
            <span className="font-semibold">Value:</span> {item.result.result_value}{" "}
            {item.result.unit ? item.result.unit : ""}
          </div>
          <div>
            <span className="font-semibold">Ref. Range:</span> {item.result.reference_range || "—"}
          </div>
          <div>
            <span className="font-semibold">Status:</span>{" "}
            {item.result.is_abnormal ? "Abnormal (Clinician Notified)" : "Within Normal Limits"}
          </div>
        </div>
        {item.result.interpretation_notes && (
          <p className="mt-1.5 opacity-90">
            <span className="font-semibold">Notes:</span> {item.result.interpretation_notes}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="mt-3">
      <ActionToastFeedback state={state} successTitle="Lab Result Recorded" />
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-berry transition-colors hover:bg-blush"
      >
        <FlaskConical className="size-3.5" aria-hidden="true" />
        <span>{open ? "Close Result Form" : "Record Lab Result"}</span>
      </button>

      {open && (
        <form action={action} className="mt-3 space-y-3 rounded-2xl border border-line bg-soft/60 p-4">
          <input type="hidden" name="request_id" value={item.id} />

          {state.status !== "idle" && state.message && (
            <div
              role="status"
              className={`rounded-xl border px-3 py-2 text-xs font-medium ${
                state.status === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {state.message}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-ink">
                Result Value <span className="text-berry">*</span>
              </label>
              <input
                name="result_value"
                required
                placeholder="e.g. Positive / 9.2"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink">Unit</label>
              <input
                name="unit"
                placeholder="e.g. g/dL, mmol/L"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink">Reference Range</label>
              <input
                name="reference_range"
                placeholder="e.g. 11.5 - 15.5"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-ink">Interpretation Notes</label>
              <input
                name="interpretation_notes"
                placeholder="Clinical lab commentary..."
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
            <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-rose-700">
              <input type="checkbox" name="is_abnormal" className="size-4 accent-berry" />
              Flag as Abnormal Result (alerts clinician &amp; creates follow-up)
            </label>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-9 items-center justify-center rounded-full bg-berry px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {pending ? "Saving Result..." : "Save & Notify Clinician"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function LabWorkspace({
  data,
  patients,
  canRequestTests,
  canRecordResults,
  facilityHasLab,
}: LabWorkspaceProps) {
  const [filter, setFilter] = useState<"all" | "pending" | "completed" | "referred_external" | "abnormal">("all");
  const [requestState, requestAction, requestPending] = useActionState(createLabRequestAction, { status: "idle" });

  if (!data) {
    return (
      <div className="rounded-3xl border border-line bg-white p-6 text-sm text-muted">
        Unable to load laboratory requests. Verify the backend API server is running.
      </div>
    );
  }

  const filteredResults = data.results.filter((item) => {
    if (filter === "pending") {
      return item.status === "pending" || item.status === "sample_collected" || item.status === "in_progress";
    }
    if (filter === "completed") return item.status === "completed";
    if (filter === "referred_external") return item.status === "referred_external";
    if (filter === "abnormal") return Boolean(item.result?.is_abnormal);
    return true;
  });

  return (
    <div data-tour="lab-workspace" className="space-y-6">
      <ActionToastFeedback state={requestState} successTitle="Lab Request Created" />
      <div className="grid gap-4 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => setFilter("pending")}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "pending" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Pending / Active Queue</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{data.pending_count}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to filter pending →</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("completed")}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "completed" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Completed Results</p>
          <p className="mt-2 text-3xl font-extrabold text-berry">{data.completed_count ?? 0}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to filter completed →</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("abnormal")}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "abnormal" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Abnormal Alerts</p>
          <p className="mt-2 text-3xl font-extrabold text-rose-600">{data.abnormal_count}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to filter abnormal →</p>
        </button>
      </div>

      {data.deidentified_mode ? (
        <div className="rounded-3xl border border-line bg-white p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-berry" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-ink">LGA De-Identified Laboratory Surveillance View</h2>
              <p className="mt-1 text-sm text-muted">
                Per Nigeria Data Protection Act (NDPA 2023) data minimisation rules, LGA supervisors and system
                administrators view aggregate diagnostic counts across Okene PHC facilities without individual patient
                identifiers.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {!facilityHasLab && (
            <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
              <p className="font-bold">Facility Capability Gate Active (No Internal Laboratory)</p>
              <p className="mt-0.5">
                This PHC does not have an on-site laboratory. New diagnostic test requests are automatically routed to{" "}
                <span className="font-semibold">Reference Hospital, Okene</span> (or your specified external lab) as{" "}
                <code>referred_external</code>.
              </p>
            </div>
          )}

          {canRequestTests && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <Microscope className="size-5 text-berry" aria-hidden="true" />
                <h2 className="text-base font-bold text-ink">Order Laboratory Investigation</h2>
              </div>

              <form action={requestAction} className="mt-4 space-y-4">
                {requestState.status !== "idle" && requestState.message && (
                  <div
                    role="status"
                    className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                      requestState.status === "error"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {requestState.message}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label htmlFor="lab-patient" className="block text-xs font-semibold text-ink">
                      Patient <span className="text-berry">*</span>
                    </label>
                    <select
                      id="lab-patient"
                      name="patient_id"
                      required
                      defaultValue=""
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    >
                      <option value="" disabled>
                        Select facility patient...
                      </option>
                      {patients.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.full_name} ({p.patient_number})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="lab-code" className="block text-xs font-semibold text-ink">
                      Test Code <span className="text-berry">*</span>
                    </label>
                    <input
                      id="lab-code"
                      name="test_code"
                      required
                      placeholder="e.g. MP-RDT, PCV, FBS"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>

                  <div>
                    <label htmlFor="lab-name" className="block text-xs font-semibold text-ink">
                      Test Name <span className="text-berry">*</span>
                    </label>
                    <input
                      id="lab-name"
                      name="test_name"
                      required
                      placeholder="e.g. Malaria Parasite RDT"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>

                  <div>
                    <label htmlFor="lab-priority" className="block text-xs font-semibold text-ink">
                      Priority
                    </label>
                    <select
                      id="lab-priority"
                      name="priority"
                      defaultValue="routine"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    >
                      <option value="routine">Routine</option>
                      <option value="urgent">Urgent</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="lab-indication" className="block text-xs font-semibold text-ink">
                      Clinical Indication
                    </label>
                    <input
                      id="lab-indication"
                      name="clinical_indication"
                      placeholder="e.g. Fever x 3 days, rule out malaria / anaemia"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>
                  <div>
                    <label htmlFor="lab-external" className="block text-xs font-semibold text-ink">
                      External Lab Facility (optional)
                    </label>
                    <input
                      id="lab-external"
                      name="external_lab_facility"
                      placeholder="Defaults to Reference Hospital, Okene if facility lacks lab"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={requestPending}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-berry px-5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {requestPending ? "Submitting..." : "Submit Lab Request"}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-ink">Laboratory Queue &amp; Diagnostic History</h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "all", label: "All" },
                    { key: "pending", label: "Pending / Active" },
                    { key: "completed", label: "Completed" },
                    { key: "referred_external", label: "External Lab" },
                    { key: "abnormal", label: "Abnormal Alerts" },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setFilter(tab.key)}
                    className={`h-8 rounded-full px-3 text-xs font-semibold transition-colors ${
                      filter === tab.key ? "bg-berry text-white" : "bg-soft text-muted hover:text-berry"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredResults.length === 0 ? (
              <p className="mt-6 text-center text-sm text-muted">No laboratory requests match this filter.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredResults.map((item) => (
                  <article key={item.id} className="rounded-2xl border border-line bg-warm/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-bold text-berry">
                            {item.test_code}
                          </span>
                          <h3 className="text-sm font-bold text-ink">{item.test_name}</h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              item.priority === "urgent"
                                ? "bg-rose-100 text-rose-700"
                                : "bg-soft text-muted"
                            }`}
                          >
                            {item.priority === "urgent" ? "Urgent" : "Routine"}
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-ink border border-line">
                            {item.status_label}
                          </span>
                        </div>

                        <p className="mt-1.5 text-xs text-ink">
                          <span className="font-semibold">{item.patient_name}</span> ({item.patient_number}) ·
                          Requested by {item.requested_by_name} ·{" "}
                          {new Date(item.requested_at).toLocaleString()}
                        </p>

                        {item.clinical_indication && (
                          <p className="mt-1 text-xs text-muted">Indication: {item.clinical_indication}</p>
                        )}
                        {item.external_lab_facility && (
                          <p className="mt-1 text-xs font-medium text-amber-800">
                            External Lab Routing: {item.external_lab_facility}
                          </p>
                        )}
                      </div>

                      {canRecordResults && item.status !== "completed" && item.status !== "referred_external" && (
                        <div className="flex flex-wrap gap-1.5">
                          {item.status === "pending" && (
                            <form action={updateLabStatusAction}>
                              <input type="hidden" name="request_id" value={item.id} />
                              <input type="hidden" name="status" value="sample_collected" />
                              <button
                                type="submit"
                                className="h-8 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-soft"
                              >
                                Mark Sample Collected
                              </button>
                            </form>
                          )}
                          {(item.status === "pending" || item.status === "sample_collected") && (
                            <form action={updateLabStatusAction}>
                              <input type="hidden" name="request_id" value={item.id} />
                              <input type="hidden" name="status" value="in_progress" />
                              <button
                                type="submit"
                                className="h-8 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-soft"
                              >
                                Mark In Progress
                              </button>
                            </form>
                          )}
                        </div>
                      )}
                    </div>

                    {canRecordResults || item.result ? <LabResultPanel item={item} /> : null}
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
