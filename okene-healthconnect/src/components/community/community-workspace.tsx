"use client";

import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { CalendarPlus, CheckCircle2, ClipboardCheck, Home, ShieldCheck } from "lucide-react";
import {
  completeOutreachAction,
  createHouseholdAction,
  createOutreachAction,
  logHouseholdVisitAction,
} from "@/lib/community_notifications/actions";
import type {
  CommunityOutreachItem,
  HouseholdsResponse,
  HouseholdVisitsResponse,
  OutreachesResponse,
} from "@/lib/community_notifications/types";

type CommunityWorkspaceProps = {
  households: HouseholdsResponse | null;
  outreaches: OutreachesResponse | null;
  visits: HouseholdVisitsResponse | null;
  canRegisterHousehold: boolean;
  canLogOutreachOrVisit: boolean;
};

function OutreachCompletePanel({ item }: { item: CommunityOutreachItem }) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState(completeOutreachAction, { status: "idle" });

  if (item.status === "completed") {
    return (
      <div className="mt-2 rounded-2xl border border-emerald-200 bg-emerald-50/70 px-3 py-2 text-xs text-emerald-950">
        <span className="font-bold">Completed:</span> {item.participants_count} participants ·{" "}
        {item.screened_count} screened · {item.referrals_generated} referrals
        {item.summary_notes ? ` — ${item.summary_notes}` : ""}
      </div>
    );
  }

  return (
    <div className="mt-2">
      <ActionToastFeedback state={state} successTitle="Outreach Updated" />
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-berry hover:bg-blush"
      >
        <CheckCircle2 className="size-3.5" aria-hidden="true" />
        <span>{open ? "Cancel" : "Record Outreach Outcomes"}</span>
      </button>

      {open && (
        <form action={action} className="mt-2 space-y-3 rounded-2xl border border-line bg-soft/60 p-3.5">
          <input type="hidden" name="outreach_id" value={item.id} />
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
              <label className="block text-[11px] font-semibold text-ink">Participants</label>
              <input
                type="number"
                name="participants_count"
                min={0}
                defaultValue={0}
                required
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink">Screened</label>
              <input
                type="number"
                name="screened_count"
                min={0}
                defaultValue={0}
                required
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-ink">Referrals Generated</label>
              <input
                type="number"
                name="referrals_generated"
                min={0}
                defaultValue={0}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink">Summary Notes</label>
            <input
              name="summary_notes"
              placeholder="Outreach findings and community feedback..."
              className="mt-1 h-9 w-full rounded-xl border border-line bg-white px-3 text-xs text-ink"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-8 items-center rounded-full bg-berry px-4 text-xs font-bold text-white"
            >
              {pending ? "Saving..." : "Complete Outreach"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function CommunityWorkspace({
  households,
  outreaches,
  visits,
  canRegisterHousehold,
  canLogOutreachOrVisit,
}: CommunityWorkspaceProps) {
  const [hhState, hhAction, hhPending] = useActionState(createHouseholdAction, { status: "idle" });
  const [visitState, visitAction, visitPending] = useActionState(logHouseholdVisitAction, { status: "idle" });
  const [outState, outAction, outPending] = useActionState(createOutreachAction, { status: "idle" });

  if (!households || !outreaches) {
    return (
      <div className="rounded-3xl border border-line bg-white p-6 text-sm text-muted">
        Unable to load community health data. Verify the backend API server is running.
      </div>
    );
  }

  return (
    <div data-tour="community-workspace" className="space-y-6">
      <ActionToastFeedback state={hhState} successTitle="Household Registered" />
      <ActionToastFeedback state={visitState} successTitle="Home Visit Logged" />
      <ActionToastFeedback state={outState} successTitle="Outreach Scheduled" />
      <div className="grid gap-4 sm:grid-cols-4">
        <a
          href="#household-visits"
          className="rounded-3xl border border-line bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Households Registered</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{households.total_households}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View household records ↓</p>
        </a>
        <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">ITN Mosquito Net Coverage</p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">{households.mosquito_net_coverage_pct}%</p>
        </div>
        <a
          href="#household-visits"
          className="rounded-3xl border border-line bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">CHW Household Visits</p>
          <p className="mt-2 text-3xl font-extrabold text-berry">{households.total_visits}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View recent visits ↓</p>
        </a>
        <a
          href="#community-outreaches"
          className="rounded-3xl border border-line bg-white p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Outreach People Screened</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{outreaches.total_screened}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View outreaches ↓</p>
        </a>
      </div>

      {households.deidentified_mode ? (
        <div className="rounded-3xl border border-line bg-white p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="mt-0.5 size-5 shrink-0 text-berry" aria-hidden="true" />
            <div>
              <h2 className="text-base font-bold text-ink">LGA De-Identified Community Coverage Surveillance</h2>
              <p className="mt-1 text-sm text-muted">
                Per NDPA 2023 data minimisation rules, LGA supervisors and system administrators view ward-level
                outreach metrics and aggregate household coverage without personal household names or phone numbers.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          {canRegisterHousehold && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <Home className="size-5 text-berry" aria-hidden="true" />
                <h2 className="text-base font-bold text-ink">Register Community Household</h2>
              </div>

              <form action={hhAction} className="mt-4 space-y-3">
                {hhState.status !== "idle" && hhState.message && (
                  <div
                    role="status"
                    className={`rounded-2xl border px-3 py-2 text-xs font-semibold ${
                      hhState.status === "error"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {hhState.message}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink">
                      Head of Household <span className="text-berry">*</span>
                    </label>
                    <input
                      name="head_of_household_name"
                      required
                      placeholder="e.g. Alhaji Ibrahim Bello"
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">Phone</label>
                    <input
                      name="phone"
                      placeholder="0803..."
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">
                      Ward <span className="text-berry">*</span>
                    </label>
                    <input
                      name="ward"
                      required
                      placeholder="e.g. Bariki, Agassa, Orietesu"
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">
                      Community / Quarters <span className="text-berry">*</span>
                    </label>
                    <input
                      name="community"
                      required
                      placeholder="e.g. Check-Point Quarters"
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">Water Source</label>
                    <input
                      name="water_source"
                      placeholder="Borehole / Well / Pipe-borne"
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">Sanitation Type</label>
                    <input
                      name="sanitation_type"
                      placeholder="Flush / VIP Latrine"
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <input type="checkbox" name="has_treated_mosquito_nets" className="size-4 accent-berry" />
                  Household has insecticide-treated mosquito nets (LLIN)
                </label>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={hhPending}
                    className="inline-flex h-9 items-center rounded-full bg-berry px-4 text-xs font-bold text-white"
                  >
                    {hhPending ? "Saving..." : "Register Household"}
                  </button>
                </div>
              </form>
            </section>
          )}

          {canLogOutreachOrVisit && (
            <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
              <div className="flex items-center gap-2">
                <ClipboardCheck className="size-5 text-berry" aria-hidden="true" />
                <h2 className="text-base font-bold text-ink">Log CHW Household Visit</h2>
              </div>

              <form action={visitAction} className="mt-4 space-y-3">
                {visitState.status !== "idle" && visitState.message && (
                  <div
                    role="status"
                    className={`rounded-2xl border px-3 py-2 text-xs font-semibold ${
                      visitState.status === "error"
                        ? "border-rose-200 bg-rose-50 text-rose-800"
                        : "border-emerald-200 bg-emerald-50 text-emerald-800"
                    }`}
                  >
                    {visitState.message}
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-semibold text-ink">
                      Household <span className="text-berry">*</span>
                    </label>
                    <select
                      name="household_id"
                      required
                      defaultValue=""
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    >
                      <option value="" disabled>
                        Select household...
                      </option>
                      {households.results.map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.household_code} · {h.head_of_household_name} ({h.ward})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">
                      Visit Date <span className="text-berry">*</span>
                    </label>
                    <input
                      type="date"
                      name="visit_date"
                      required
                      defaultValue={new Date().toISOString().slice(0, 10)}
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-ink">
                      Visit Purpose <span className="text-berry">*</span>
                    </label>
                    <input
                      name="purpose"
                      required
                      placeholder="e.g. Immunisation defaulter tracing & ANC follow-up"
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">Pregnant Women Identified</label>
                    <input
                      type="number"
                      name="pregnant_women_identified"
                      min={0}
                      defaultValue={0}
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-ink">Under-5 Children Checked</label>
                    <input
                      type="number"
                      name="under_five_children_checked"
                      min={0}
                      defaultValue={0}
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-ink">Findings</label>
                    <input
                      name="findings"
                      placeholder="Key observations or referrals advised..."
                      className="mt-1 h-9 w-full rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <input type="checkbox" name="follow_up_required" className="size-4 accent-berry" />
                  Flag household for follow-up visit
                </label>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={visitPending}
                    className="inline-flex h-9 items-center rounded-full bg-berry px-4 text-xs font-bold text-white"
                  >
                    {visitPending ? "Logging..." : "Log Household Visit"}
                  </button>
                </div>
              </form>
            </section>
          )}
        </div>
      )}

      {canLogOutreachOrVisit && !households.deidentified_mode && (
        <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <CalendarPlus className="size-5 text-berry" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">Schedule Community Outreach / Screening</h2>
          </div>

          <form action={outAction} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {outState.status !== "idle" && outState.message && (
              <div
                role="status"
                className={`sm:col-span-2 lg:col-span-5 rounded-2xl border px-3 py-2 text-xs font-semibold ${
                  outState.status === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {outState.message}
              </div>
            )}

            <input
              name="title"
              required
              placeholder="Outreach Title"
              className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
            />
            <select
              name="activity_type"
              defaultValue="community_screening"
              className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
            >
              <option value="outreach_clinic">Mobile Outreach Clinic</option>
              <option value="community_screening">Community Health Screening</option>
              <option value="health_education_campaign">Health Education Campaign</option>
              <option value="immunisation_drive">Community Immunisation Drive</option>
            </select>
            <input
              name="ward"
              required
              placeholder="Ward"
              className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
            />
            <input
              name="community"
              required
              placeholder="Community"
              className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
            />
            <div className="flex gap-2">
              <input
                type="date"
                name="scheduled_date"
                required
                defaultValue={new Date().toISOString().slice(0, 10)}
                className="h-9 flex-1 rounded-xl border border-line bg-soft/50 px-2.5 text-xs text-ink"
              />
              <button
                type="submit"
                disabled={outPending}
                className="h-9 rounded-full bg-berry px-4 text-xs font-bold text-white"
              >
                {outPending ? "..." : "Schedule"}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section id="community-outreaches" className="rounded-3xl border border-line bg-white p-6 shadow-xs">
          <h2 className="text-base font-bold text-ink">Community Outreaches ({outreaches.results.length})</h2>
          {outreaches.results.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No outreaches scheduled yet.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {outreaches.results.map((item) => (
                <article key={item.id} className="rounded-2xl border border-line bg-warm/60 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-ink">{item.title}</h3>
                    <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-semibold text-berry">
                      {item.status_label}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {item.activity_type_label} · {item.ward} ({item.community}) · {item.scheduled_date} · Lead:{" "}
                    {item.lead_chw_name}
                  </p>
                  {canLogOutreachOrVisit && !households.deidentified_mode && <OutreachCompletePanel item={item} />}
                </article>
              ))}
            </div>
          )}
        </section>

        {!households.deidentified_mode && (
          <section id="household-visits" className="rounded-3xl border border-line bg-white p-6 shadow-xs">
            <h2 className="text-base font-bold text-ink">Recent Household Visits ({visits?.results.length ?? 0})</h2>
            {!visits || visits.results.length === 0 ? (
              <p className="mt-4 text-sm text-muted">No household visits logged yet.</p>
            ) : (
              <div className="mt-4 space-y-3">
                {visits.results.map((v) => (
                  <article key={v.id} className="rounded-2xl border border-line bg-warm/60 p-4 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-ink">
                        {v.household_code} · {v.head_of_household_name}
                      </span>
                      <span className="text-muted">{v.visit_date}</span>
                    </div>
                    <p className="mt-1 font-medium text-berry">{v.purpose}</p>
                    <p className="mt-1 text-muted">
                      Pregnant Women: {v.pregnant_women_identified} · U5 Checked: {v.under_five_children_checked} ·
                      CHW: {v.chw_name}
                    </p>
                    {v.findings && <p className="mt-1 text-ink">{v.findings}</p>}
                  </article>
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
