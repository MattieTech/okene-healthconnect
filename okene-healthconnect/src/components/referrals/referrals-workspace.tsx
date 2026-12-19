"use client";

import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { ArrowRight, CheckCircle2, FileCheck2, Printer, Send, ShieldCheck, X } from "lucide-react";
import type { FacilitySummary } from "@/lib/appointments/types";
import {
  createReferralAction,
  recordCounterReferralAction,
  updateReferralStatusAction,
} from "@/lib/lab_referrals/actions";
import type { ReferralItem, ReferralsResponse } from "@/lib/lab_referrals/types";
import type { PatientListItem } from "@/lib/patients/types";

type ReferralsWorkspaceProps = {
  data: ReferralsResponse | null;
  patients: PatientListItem[];
  facilities: FacilitySummary[];
  currentFacilityId?: string;
  canCreateReferral: boolean;
  canManageReferral: boolean;
};

function CounterReferralPanel({
  item,
  canManageReferral,
}: {
  item: ReferralItem;
  canManageReferral: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(recordCounterReferralAction, { status: "idle" });

  if (item.counter_referral) {
    return (
      <div className="mt-3 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 text-xs text-emerald-950">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-bold">
            <CheckCircle2 className="size-4 text-emerald-600" aria-hidden="true" />
            <span>Counter-Referral Feedback Received (Loop Closed)</span>
          </div>
          <span className="text-[11px] opacity-80">
            By {item.counter_referral.receiving_clinician_name} ·{" "}
            {new Date(item.counter_referral.recorded_at).toLocaleString()}
          </span>
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          <div>
            <span className="font-semibold">Final Diagnosis:</span> {item.counter_referral.final_diagnosis}
          </div>
          <div>
            <span className="font-semibold">Treatment Provided:</span> {item.counter_referral.treatment_provided}
          </div>
          <div>
            <span className="font-semibold">PHC Follow-Up Plan:</span> {item.counter_referral.phc_follow_up_plan}
          </div>
        </div>
      </div>
    );
  }

  if (!canManageReferral) return null;

  return (
    <div className="mt-3">
      <ActionToastFeedback state={state} successTitle="Counter-Referral Saved" />
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-berry transition-colors hover:bg-blush"
      >
        <FileCheck2 className="size-3.5" aria-hidden="true" />
        <span>{open ? "Close Counter-Referral Form" : "Record Counter-Referral Feedback"}</span>
      </button>

      {open && (
        <form action={action} className="mt-3 space-y-3 rounded-2xl border border-line bg-soft/60 p-4">
          <input type="hidden" name="referral_id" value={item.id} />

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

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-ink">
                Receiving Clinician Name <span className="text-berry">*</span>
              </label>
              <input
                name="receiving_clinician_name"
                required
                placeholder="e.g. Dr. Musa Yakubu (Reference Hospital)"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink">
                Confirmed / Final Diagnosis <span className="text-berry">*</span>
              </label>
              <input
                name="final_diagnosis"
                required
                placeholder="e.g. Pre-eclampsia stabilised"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-ink">
                Treatment Provided at Receiving Facility <span className="text-berry">*</span>
              </label>
              <input
                name="treatment_provided"
                required
                placeholder="e.g. IV MgSO4 + antihypertensive therapy"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink">
                PHC Follow-Up Plan <span className="text-berry">*</span>
              </label>
              <input
                name="phc_follow_up_plan"
                required
                placeholder="e.g. Weekly BP monitoring at Okene Central PHC"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink outline-none focus:border-berry"
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-9 items-center justify-center rounded-full bg-berry px-4 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {pending ? "Saving..." : "Close Referral Loop"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function ReferralsWorkspace({
  data,
  patients,
  facilities,
  currentFacilityId,
  canCreateReferral,
  canManageReferral,
}: ReferralsWorkspaceProps) {
  const [filter, setFilter] = useState<"all" | "active" | "attended" | "completed" | "rejected" | "did_not_attend">("all");
  const [rejectOpenId, setRejectOpenId] = useState<string | null>(null);
  const [printItem, setPrintItem] = useState<ReferralItem | null>(null);
  const [createState, createAction, createPending] = useActionState(createReferralAction, { status: "idle" });

  if (!data) {
    return (
      <div className="rounded-3xl border border-line bg-white p-6 text-sm text-muted">
        Unable to load referrals. Verify the backend API server is running.
      </div>
    );
  }

  const destinationFacilities = facilities.filter((f) => f.id !== currentFacilityId);
  const defaultDestination =
    destinationFacilities.find((f) => f.name.toLowerCase().includes("reference hospital"))?.id ??
    destinationFacilities[0]?.id ??
    "";

  const filteredResults = data.results.filter((item) => {
    if (filter === "active") return ["issued", "acknowledged", "accepted"].includes(item.status);
    if (filter === "attended") return ["patient_attended", "treatment_completed"].includes(item.status);
    if (filter === "completed") return ["completed", "closed"].includes(item.status);
    if (filter === "rejected") return item.status === "rejected";
    if (filter === "did_not_attend") return item.status === "did_not_attend";
    return true;
  });

  return (
    <div className="space-y-6">
      <ActionToastFeedback state={createState} successTitle="Referral Created" />
      <div className="grid gap-4 sm:grid-cols-3 print:hidden">
        <button
          type="button"
          onClick={() => setFilter("all")}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "all" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Total Electronic Referrals</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{data.total_referrals}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to view all →</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("completed")}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "completed" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Counter-Referrals Closed</p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">
            {data.completed_counter_referrals ?? 0}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to filter closed →</p>
        </button>
        <button
          type="button"
          onClick={() => setFilter("did_not_attend")}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "did_not_attend" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Did Not Attend (Follow-Up)</p>
          <p className="mt-2 text-3xl font-extrabold text-rose-600">{data.did_not_attend_count ?? 0}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to filter defaulters →</p>
        </button>
      </div>

      {printItem && (
        <div className="rounded-3xl border-2 border-berry bg-white p-6 shadow-md">
          <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-berry">
                Okene LGA Primary Healthcare · Official Electronic Referral Slip
              </p>
              <h2 className="mt-1 text-xl font-extrabold text-ink">{printItem.referral_number}</h2>
              <p className="text-xs text-muted">
                Issued {new Date(printItem.referred_at).toLocaleString()} · Urgency:{" "}
                <span className="font-bold uppercase text-ink">{printItem.urgency_label}</span>
              </p>
            </div>
            <div className="flex gap-2 print:hidden">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex h-9 items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white"
              >
                <Printer className="size-3.5" aria-hidden="true" />
                <span>Print Slip</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintItem(null)}
                className="inline-flex h-9 items-center gap-1 rounded-full border border-line bg-soft px-3 text-xs font-semibold text-ink"
              >
                <X className="size-3.5" aria-hidden="true" />
                <span>Close</span>
              </button>
            </div>
          </div>

          <div className="mt-4 grid gap-4 text-xs sm:grid-cols-2">
            <div className="space-y-1">
              <p className="font-bold text-ink">Patient Identification</p>
              <p>
                <span className="text-muted">Name:</span> {printItem.patient_name}
              </p>
              <p>
                <span className="text-muted">Patient ID:</span> {printItem.patient_number}
              </p>
              <p>
                <span className="text-muted">Sex / DOB:</span> {printItem.patient_sex} · {printItem.patient_dob}
              </p>
              <p>
                <span className="text-muted">Phone:</span> {printItem.patient_phone || "—"}
              </p>
            </div>

            <div className="space-y-1">
              <p className="font-bold text-ink">Facility Transfer Route</p>
              <p>
                <span className="text-muted">Referring PHC:</span> {printItem.source_facility_name}
              </p>
              <p>
                <span className="text-muted">Receiving Facility:</span> {printItem.destination_facility_name}
              </p>
              <p>
                <span className="text-muted">Referring Officer:</span> {printItem.referred_by_name}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2 border-t border-line pt-4 text-xs">
            <p>
              <span className="font-bold text-ink">Provisional Diagnosis:</span> {printItem.provisional_diagnosis}
            </p>
            <p>
              <span className="font-bold text-ink">Reason for Referral:</span> {printItem.reason_for_referral}
            </p>
            <p>
              <span className="font-bold text-ink">Clinical Summary:</span> {printItem.clinical_summary}
            </p>
            {printItem.pre_referral_treatment && (
              <p>
                <span className="font-bold text-ink">Pre-Referral Treatment Given:</span>{" "}
                {printItem.pre_referral_treatment}
              </p>
            )}
          </div>
        </div>
      )}

      {data.deidentified_mode ? (
        <div className="rounded-3xl border border-line bg-white p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-berry" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-ink">LGA De-Identified Referral Monitoring View</h2>
              <p className="mt-1 text-sm text-muted">
                Per NDPA 2023 data minimisation rules, LGA supervisors and system administrators view aggregate
                referral volume, counter-referral closure, and non-attendance counts across Okene PHCs without
                individual patient identifiers.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <>
          {canCreateReferral && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs print:hidden">
              <div className="flex items-center gap-2">
                <Send className="size-5 text-berry" aria-hidden="true" />
                <h2 className="text-base font-bold text-ink">Issue Electronic Referral</h2>
              </div>

              <form action={createAction} className="mt-4 space-y-4">
                {createState.status !== "idle" && createState.message && (
                  <div
                    role="status"
                    className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                      createState.status === "error"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {createState.message}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label htmlFor="ref-patient" className="block text-xs font-semibold text-ink">
                      Patient <span className="text-berry">*</span>
                    </label>
                    <select
                      id="ref-patient"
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
                    <label htmlFor="ref-dest" className="block text-xs font-semibold text-ink">
                      Receiving Facility <span className="text-berry">*</span>
                    </label>
                    <select
                      id="ref-dest"
                      name="destination_facility_id"
                      required
                      defaultValue={defaultDestination}
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    >
                      <option value="" disabled>
                        Select receiving facility...
                      </option>
                      {destinationFacilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.facility_tier_label})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="ref-urgency" className="block text-xs font-semibold text-ink">
                      Urgency Level
                    </label>
                    <select
                      id="ref-urgency"
                      name="urgency"
                      defaultValue="urgent"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    >
                      <option value="emergency">Emergency (Immediate)</option>
                      <option value="urgent">Urgent (Within 24h)</option>
                      <option value="routine">Routine</option>
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ref-diag" className="block text-xs font-semibold text-ink">
                      Provisional Diagnosis <span className="text-berry">*</span>
                    </label>
                    <input
                      id="ref-diag"
                      name="provisional_diagnosis"
                      required
                      placeholder="e.g. Severe pre-eclampsia / Obstructed labour"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>
                  <div>
                    <label htmlFor="ref-reason" className="block text-xs font-semibold text-ink">
                      Reason for Referral <span className="text-berry">*</span>
                    </label>
                    <input
                      id="ref-reason"
                      name="reason_for_referral"
                      required
                      placeholder="e.g. Requires specialist obstetric & laboratory management"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="ref-summary" className="block text-xs font-semibold text-ink">
                      Clinical Summary &amp; Vitals <span className="text-berry">*</span>
                    </label>
                    <textarea
                      id="ref-summary"
                      name="clinical_summary"
                      required
                      rows={2}
                      placeholder="Presenting complaints, vitals (BP, Temp, SpO2), relevant history..."
                      className="mt-1.5 w-full rounded-2xl border border-line bg-soft/50 p-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>
                  <div>
                    <label htmlFor="ref-pre" className="block text-xs font-semibold text-ink">
                      Pre-Referral Treatment Given
                    </label>
                    <textarea
                      id="ref-pre"
                      name="pre_referral_treatment"
                      rows={2}
                      placeholder="Stabilisation drugs, IV fluids, oxygen..."
                      className="mt-1.5 w-full rounded-2xl border border-line bg-soft/50 p-3 text-xs text-ink outline-none focus:border-berry"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={createPending}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-berry px-5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
                  >
                    {createPending ? "Issuing Referral..." : "Issue Referral & Generate Slip"}
                  </button>
                </div>
              </form>
            </section>
          )}

          <section className="rounded-3xl border border-line bg-white p-6 shadow-xs print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-base font-bold text-ink">Referral Register &amp; Counter-Referral Tracking</h2>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { key: "all", label: "All" },
                    { key: "active", label: "Submitted / Accepted" },
                    { key: "attended", label: "Attended / Treating" },
                    { key: "completed", label: "Counter-Referred / Closed" },
                    { key: "rejected", label: "Rejected" },
                    { key: "did_not_attend", label: "Did Not Attend" },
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
              <p className="mt-6 text-center text-sm text-muted">No referrals match this filter.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {filteredResults.map((item) => (
                  <article key={item.id} className="rounded-2xl border border-line bg-warm/60 p-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-bold text-berry">
                            {item.referral_number}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              item.urgency === "emergency"
                                ? "bg-rose-100 text-rose-700"
                                : item.urgency === "urgent"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-soft text-muted"
                            }`}
                          >
                            {item.urgency_label}
                          </span>
                          <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-[11px] font-semibold text-ink">
                            {item.status_label}
                          </span>
                          {currentFacilityId && (
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                item.destination_facility === currentFacilityId
                                  ? "bg-sky-50 text-sky-800"
                                  : "bg-soft text-muted"
                              }`}
                            >
                              {item.destination_facility === currentFacilityId ? "Inbound" : "Outbound"}
                            </span>
                          )}
                        </div>

                        <p className="mt-2 flex flex-wrap items-center gap-1.5 text-xs font-semibold text-ink">
                          <span>{item.patient_name}</span>
                          <span className="text-muted">({item.patient_number})</span>
                          <span className="text-muted">·</span>
                          <span>{item.source_facility_name}</span>
                          <ArrowRight className="size-3.5 text-berry" aria-hidden="true" />
                          <span className="text-berry">{item.destination_facility_name}</span>
                        </p>

                        <p className="mt-1 text-xs text-ink">
                          <span className="font-semibold">Diagnosis:</span> {item.provisional_diagnosis} ·{" "}
                          <span className="font-semibold">Reason:</span> {item.reason_for_referral}
                        </p>
                        <p className="mt-1 text-xs text-muted">
                          Referred by {item.referred_by_name} · {new Date(item.referred_at).toLocaleString()}
                        </p>
                        {item.rejection_reason && (
                          <p className="mt-1 text-xs font-medium text-rose-700">
                            Rejection reason: {item.rejection_reason}
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => setPrintItem(item)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-soft"
                        >
                          <Printer className="size-3.5" aria-hidden="true" />
                          <span>Print Slip</span>
                        </button>

                        {canManageReferral && !["closed", "rejected"].includes(item.status) && (
                          <>
                            {item.status === "issued" && (
                              <>
                                <form action={updateReferralStatusAction}>
                                  <input type="hidden" name="referral_id" value={item.id} />
                                  <input type="hidden" name="status" value="acknowledged" />
                                  <button
                                    type="submit"
                                    className="h-8 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-soft"
                                  >
                                    Acknowledge
                                  </button>
                                </form>
                                <form action={updateReferralStatusAction}>
                                  <input type="hidden" name="referral_id" value={item.id} />
                                  <input type="hidden" name="status" value="accepted" />
                                  <button
                                    type="submit"
                                    className="h-8 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                                  >
                                    Accept
                                  </button>
                                </form>
                                <button
                                  type="button"
                                  onClick={() => setRejectOpenId(rejectOpenId === item.id ? null : item.id)}
                                  className="h-8 rounded-full border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                                >
                                  Reject
                                </button>
                              </>
                            )}
                            {["issued", "acknowledged", "accepted"].includes(item.status) && (
                              <>
                                <form action={updateReferralStatusAction}>
                                  <input type="hidden" name="referral_id" value={item.id} />
                                  <input type="hidden" name="status" value="patient_attended" />
                                  <button
                                    type="submit"
                                    className="h-8 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                                  >
                                    Mark Attended
                                  </button>
                                </form>
                                <form action={updateReferralStatusAction}>
                                  <input type="hidden" name="referral_id" value={item.id} />
                                  <input type="hidden" name="status" value="did_not_attend" />
                                  <button
                                    type="submit"
                                    className="h-8 rounded-full border border-rose-200 bg-rose-50 px-3 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                                  >
                                    Did Not Attend
                                  </button>
                                </form>
                              </>
                            )}
                            {item.status === "patient_attended" && (
                              <form action={updateReferralStatusAction}>
                                <input type="hidden" name="referral_id" value={item.id} />
                                <input type="hidden" name="status" value="treatment_completed" />
                                <button
                                  type="submit"
                                  className="h-8 rounded-full border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                                >
                                  Treatment Completed
                                </button>
                              </form>
                            )}
                            {item.status === "completed" && (
                              <form action={updateReferralStatusAction}>
                                <input type="hidden" name="referral_id" value={item.id} />
                                <input type="hidden" name="status" value="closed" />
                                <button
                                  type="submit"
                                  className="h-8 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-soft"
                                >
                                  Close Referral
                                </button>
                              </form>
                            )}
                          </>
                        )}
                      </div>
                    </div>

                    {rejectOpenId === item.id && (
                      <form
                        action={async (fd) => {
                          await updateReferralStatusAction(fd);
                          setRejectOpenId(null);
                        }}
                        className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-rose-200 bg-rose-50/60 p-3"
                      >
                        <input type="hidden" name="referral_id" value={item.id} />
                        <input type="hidden" name="status" value="rejected" />
                        <input
                          name="rejection_reason"
                          required
                          placeholder="Reason for rejecting referral (required)..."
                          className="h-9 min-w-56 flex-1 rounded-xl border border-rose-200 bg-white px-3 text-xs text-ink outline-none focus:border-rose-400"
                        />
                        <button
                          type="submit"
                          className="h-9 rounded-full bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700"
                        >
                          Confirm Reject
                        </button>
                      </form>
                    )}

                    <CounterReferralPanel item={item} canManageReferral={canManageReferral} />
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
