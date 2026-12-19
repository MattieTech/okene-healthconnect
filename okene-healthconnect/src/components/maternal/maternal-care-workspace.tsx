"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { AlertTriangle, CalendarHeart, HeartHandshake, Lock, ShieldCheck } from "lucide-react";
import type { FacilitySummary } from "@/lib/appointments/types";
import {
  recordAncVisitAction,
  recordDeliveryAction,
  recordFamilyPlanningAction,
  recordPostnatalVisitAction,
  registerPregnancyAction,
  type MaternalActionState,
} from "@/lib/maternal/actions";
import type {
  ANCEpisodeItem,
  ANCEpisodesResponse,
  FamilyPlanningItem,
  PostnatalVisitItem,
} from "@/lib/maternal/types";
import type { PatientListItem } from "@/lib/patients/types";

function EpisodeActionsPanel({ ep, todayIso }: { ep: ANCEpisodeItem; todayIso: string }) {
  const [panel, setPanel] = useState<"none" | "anc_visit" | "delivery" | "pnc">("none");
  const [visitState, visitAction, visitPending] = useActionState<MaternalActionState, FormData>(recordAncVisitAction, { status: "idle" });
  const [delState, delAction, delPending] = useActionState<MaternalActionState, FormData>(recordDeliveryAction, { status: "idle" });
  const [pncState, pncAction, pncPending] = useActionState<MaternalActionState, FormData>(recordPostnatalVisitAction, { status: "idle" });

  return (
    <div className="mt-4 space-y-3 border-t border-line pt-3">
      <ActionToastFeedback state={visitState} successTitle="ANC Visit Recorded" />
      <ActionToastFeedback state={delState} successTitle="Delivery Recorded" />
      <ActionToastFeedback state={pncState} successTitle="Postnatal Visit Recorded" />
      <div className="flex flex-wrap gap-2">
        {ep.status === "active" && (
          <button
            type="button"
            onClick={() => setPanel((p) => (p === "anc_visit" ? "none" : "anc_visit"))}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-berry px-3.5 text-xs font-semibold text-white hover:bg-berry-dark"
          >
            + Record ANC Observation
          </button>
        )}

        {ep.status === "active" && ep.facility_has_delivery && (
          <button
            type="button"
            onClick={() => setPanel((p) => (p === "delivery" ? "none" : "delivery"))}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3.5 text-xs font-semibold text-berry hover:bg-soft"
          >
            Record Delivery
          </button>
        )}

        <button
          type="button"
          onClick={() => setPanel((p) => (p === "pnc" ? "none" : "pnc"))}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3.5 text-xs font-semibold text-ink hover:bg-soft"
        >
          + Postnatal Visit
        </button>
      </div>

      {(visitState.message || delState.message || pncState.message) && (
        <p className="rounded-xl bg-soft px-3 py-2 text-xs font-semibold text-berry">
          {visitState.message || delState.message || pncState.message}
        </p>
      )}

      {panel === "anc_visit" && (
        <form action={visitAction} className="grid grid-cols-2 gap-3 rounded-2xl border border-line bg-white p-4 text-xs sm:grid-cols-4">
          <input type="hidden" name="episode_id" value={ep.id} />
          <input name="systolic_bp" type="number" required placeholder="Systolic BP *" className="h-9 rounded-lg border border-line px-2.5" />
          <input name="diastolic_bp" type="number" required placeholder="Diastolic BP *" className="h-9 rounded-lg border border-line px-2.5" />
          <input name="weight_kg" type="number" step="0.1" required placeholder="Weight kg *" className="h-9 rounded-lg border border-line px-2.5" />
          <input name="fetal_heart_rate" type="number" placeholder="Fetal HR (bpm)" className="h-9 rounded-lg border border-line px-2.5" />
          <input name="fundal_height_cm" type="number" step="0.1" placeholder="Fundal Ht (cm)" className="h-9 rounded-lg border border-line px-2.5" />
          <select name="urine_protein" defaultValue="negative" className="h-9 rounded-lg border border-line px-2">
            <option value="negative">Urine Protein: Neg</option>
            <option value="+">Urine Protein: +</option>
            <option value="++">Urine Protein: ++</option>
            <option value="+++">Urine Protein: +++</option>
          </select>
          <input name="haemoglobin_g_dl" type="number" step="0.1" placeholder="Hb (g/dL)" className="h-9 rounded-lg border border-line px-2.5" />
          <input name="next_appointment_date" type="date" min={todayIso} className="h-9 rounded-lg border border-line px-2.5" />
          <div className="col-span-2 flex flex-wrap gap-4 sm:col-span-4">
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" name="oedema_present" className="accent-berry" /> Oedema
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" name="iptp_sp_given" className="accent-berry" /> IPTp-SP
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" name="tt_vaccine_given" className="accent-berry" /> TT/Td Vaccine
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input type="checkbox" name="iron_folate_dispensed" defaultChecked className="accent-berry" /> Iron/Folate
            </label>
          </div>
          <div className="col-span-2 flex justify-end sm:col-span-4">
            <button type="submit" disabled={visitPending} className="h-9 cursor-pointer rounded-full bg-berry px-4 font-semibold text-white">
              {visitPending ? "Evaluating Risks…" : "Save ANC Observation"}
            </button>
          </div>
        </form>
      )}

      {panel === "delivery" && (
        <form action={delAction} className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 text-xs sm:grid-cols-3">
          <input type="hidden" name="episode_id" value={ep.id} />
          <input type="date" name="delivery_date" defaultValue={todayIso} required className="h-9 rounded-lg border border-line px-2.5" />
          <input name="delivery_mode" required placeholder="Mode (e.g. Spontaneous Vaginal)" className="h-9 rounded-lg border border-line px-2.5" />
          <input name="delivery_outcome" required placeholder="Outcome (e.g. Live birth 3.1 kg)" className="h-9 rounded-lg border border-line px-2.5" />
          <div className="flex justify-end sm:col-span-3">
            <button type="submit" disabled={delPending} className="h-9 cursor-pointer rounded-full bg-berry px-4 font-semibold text-white">
              {delPending ? "Saving…" : "Save Delivery Record"}
            </button>
          </div>
        </form>
      )}

      {panel === "pnc" && (
        <form action={pncAction} className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-white p-4 text-xs sm:grid-cols-4">
          <input type="hidden" name="anc_episode_id" value={ep.id} />
          <input type="hidden" name="mother_patient_id" value={ep.patient} />
          <select name="visit_timing" defaultValue="within_24h" className="h-9 rounded-lg border border-line px-2">
            <option value="within_24h">Within 24 Hours</option>
            <option value="day_3">Day 3 Postpartum</option>
            <option value="day_7_to_14">Days 7–14</option>
            <option value="week_6">6 Weeks Postpartum</option>
          </select>
          <input name="maternal_bp" placeholder="Maternal BP (e.g. 120/80)" className="h-9 rounded-lg border border-line px-2.5" />
          <input name="newborn_weight_kg" type="number" step="0.01" placeholder="Baby Wt (kg)" className="h-9 rounded-lg border border-line px-2.5" />
          <label className="inline-flex items-center gap-1.5 px-2">
            <input type="checkbox" name="breastfeeding_counselled" defaultChecked className="accent-berry" /> Breastfeeding Counselled
          </label>
          <div className="flex justify-end sm:col-span-4">
            <button type="submit" disabled={pncPending} className="h-9 cursor-pointer rounded-full bg-berry px-4 font-semibold text-white">
              {pncPending ? "Saving…" : "Save Postnatal Visit"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function MaternalCareWorkspace({
  episodesData,
  postnatalVisits,
  fpData,
  femalePatients,
  deliveryFacilities,
  canWriteMaternal,
  todayIso,
}: {
  episodesData: ANCEpisodesResponse | null;
  postnatalVisits: PostnatalVisitItem[];
  fpData: { allowed: boolean; results: FamilyPlanningItem[] };
  femalePatients: PatientListItem[];
  deliveryFacilities: FacilitySummary[];
  canWriteMaternal: boolean;
  todayIso: string;
}) {
  const [regState, regAction, regPending] = useActionState<MaternalActionState, FormData>(registerPregnancyAction, { status: "idle" });
  const [fpState, fpAction, fpPending] = useActionState<MaternalActionState, FormData>(recordFamilyPlanningAction, { status: "idle" });

  if (episodesData?.deidentified_mode) {
    return (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <p className="text-xs font-bold text-muted uppercase">Active ANC Pregnancies (LGA)</p>
          <p className="mt-2 text-3xl font-extrabold text-berry">{episodesData.active_pregnancies}</p>
        </div>
        <div className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <p className="text-xs font-bold text-muted uppercase">High-Risk ANC Flagged</p>
          <p className="mt-2 text-3xl font-extrabold text-berry">{episodesData.high_risk_pregnancies}</p>
        </div>
        <div className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <p className="text-xs font-bold text-muted uppercase">Recorded Deliveries</p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">{episodesData.delivered_count ?? 0}</p>
        </div>
      </section>
    );
  }

  const episodes = episodesData?.results ?? [];

  return (
    <div data-tour="maternal-workspace" className="space-y-6">
      <ActionToastFeedback state={regState} successTitle="Pregnancy Registered" />
      <ActionToastFeedback state={fpState} successTitle="Family Planning Recorded" />
      {/* KPIs */}
      {episodesData && (
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <a
            href="#anc-episodes"
            className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
          >
            <p className="text-xs font-bold text-muted uppercase">Active ANC Pregnancies</p>
            <p className="mt-1.5 text-3xl font-extrabold text-berry">{episodesData.active_pregnancies}</p>
            <p className="mt-1 text-[11px] font-semibold text-berry">View ANC registry ↓</p>
          </a>
          <a
            href="#anc-episodes"
            className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
          >
            <p className="text-xs font-bold text-muted uppercase">High-Risk Flagged for Review</p>
            <p className="mt-1.5 text-3xl font-extrabold text-berry">{episodesData.high_risk_pregnancies}</p>
            <p className="mt-1 text-[11px] font-semibold text-berry">View risk alerts ↓</p>
          </a>
          <a
            href="#anc-episodes"
            className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
          >
            <p className="text-xs font-bold text-muted uppercase">Postnatal Visits Logged</p>
            <p className="mt-1.5 text-3xl font-extrabold text-ink">{postnatalVisits.length}</p>
            <p className="mt-1 text-[11px] font-semibold text-berry">View PNC records ↓</p>
          </a>
        </section>
      )}

      {/* Register Pregnant Woman (Naegele EDD) */}
      {canWriteMaternal && (
        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <div className="flex items-center gap-2.5">
            <CalendarHeart className="size-5 text-berry" />
            <h2 className="text-base font-bold text-ink">Register Pregnant Woman for Antenatal Care</h2>
          </div>

          {regState.message && (
            <p className="mt-3 rounded-xl bg-soft px-4 py-2 text-xs font-semibold text-berry">{regState.message}</p>
          )}

          <form action={regAction} className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4">
            <select name="patient_id" required defaultValue="" className="h-10 rounded-xl border border-line bg-warm px-3 text-xs sm:col-span-2">
              <option value="" disabled>
                Select female patient *
              </option>
              {femalePatients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.patient_number} · {p.full_name}
                </option>
              ))}
            </select>
            <div>
              <input type="date" name="lmp_date" max={todayIso} required title="Last Menstrual Period (LMP)" className="h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <select name="planned_delivery_facility_id" defaultValue="" className="h-10 rounded-xl border border-line bg-warm px-3 text-xs">
              <option value="">Planned Delivery Facility (Optional)</option>
              {deliveryFacilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
            <input name="gravida" type="number" min={1} defaultValue={1} placeholder="Gravida" className="h-10 rounded-xl border border-line bg-warm px-3 text-xs" />
            <input name="para" type="number" min={0} defaultValue={0} placeholder="Para" className="h-10 rounded-xl border border-line bg-warm px-3 text-xs" />
            <label className="inline-flex items-center gap-2 rounded-xl border border-line bg-warm px-3 text-xs font-semibold text-ink">
              <input type="checkbox" name="previous_caesarean" className="size-4 accent-berry" /> Previous Caesarean
            </label>
            <button type="submit" disabled={regPending} className="h-10 cursor-pointer rounded-full bg-berry px-5 text-xs font-semibold text-white hover:bg-berry-dark">
              {regPending ? "Calculating EDD…" : "Register Pregnancy (Naegele EDD)"}
            </button>
          </form>
        </section>
      )}

      {/* Active ANC Episodes & Risk Monitoring */}
      <section id="anc-episodes" className="rounded-3xl border border-line bg-white p-6 shadow-soft">
        <h2 className="text-lg font-bold text-ink">Antenatal Care Registry &amp; Maternal Risk Monitoring ({episodes.length})</h2>

        {episodes.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No antenatal episodes registered at this facility yet.</p>
        ) : (
          <div className="mt-4 space-y-4">
            {episodes.map((ep) => (
              <article key={ep.id} className="rounded-2xl border border-line bg-warm p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-berry">{ep.patient_number}</span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold uppercase ${
                          ep.risk_level === "high"
                            ? "bg-berry text-white"
                            : ep.risk_level === "moderate"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {ep.risk_level} risk
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[0.68rem] font-semibold text-ink capitalize">
                        {ep.status}
                      </span>
                    </div>
                    <Link href={`/patients/${ep.patient}`} className="mt-1 inline-block text-base font-bold text-ink hover:text-berry">
                      {ep.patient_name}
                    </Link>
                    <p className="text-xs text-muted">
                      G{ep.gravida}P{ep.para} · LMP: {ep.lmp_date} · EDD: <strong className="text-ink">{ep.edd_date}</strong>
                      {ep.planned_delivery_facility_name ? ` · Delivery Plan: ${ep.planned_delivery_facility_name}` : ""}
                    </p>
                  </div>

                  {ep.delivery_date && (
                    <div className="rounded-xl bg-white px-3 py-2 text-xs">
                      <p className="font-bold text-emerald-700">Delivered {ep.delivery_date}</p>
                      <p className="text-muted">
                        {ep.delivery_mode} · {ep.delivery_outcome}
                      </p>
                    </div>
                  )}
                </div>

                {ep.anc_visits.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {ep.anc_visits.slice(0, 3).map((v) => (
                      <div key={v.id} className="rounded-xl border border-line bg-white p-3 text-xs">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-ink">
                            Contact #{v.contact_number} (GA {v.gestational_age_weeks} wks) · {v.visit_date}
                          </span>
                          <span className="text-muted">
                            BP {v.systolic_bp}/{v.diastolic_bp} · Wt {v.weight_kg} kg
                            {v.fetal_heart_rate ? ` · FHR ${v.fetal_heart_rate}` : ""}
                          </span>
                        </div>
                        {v.risk_flags.length > 0 && (
                          <p className="mt-1 flex items-center gap-1.5 font-semibold text-berry">
                            <AlertTriangle className="size-3.5 shrink-0" />
                            {v.risk_flags.join(" · ")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {canWriteMaternal && <EpisodeActionsPanel ep={ep} todayIso={todayIso} />}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Confidential Family Planning Section (Restricted Sensitive Clearance) */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <HeartHandshake className="size-5 text-berry" />
            <h2 className="text-base font-bold text-ink">Confidential Family Planning &amp; Reproductive Health</h2>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-soft px-3 py-1 text-xs font-bold text-berry">
            <ShieldCheck className="size-3.5" /> Restricted Access
          </span>
        </div>

        {!fpData.allowed ? (
          <div className="mt-4 flex items-center gap-2.5 rounded-2xl bg-warm p-4 text-xs text-muted">
            <Lock className="size-4 shrink-0 text-berry" />
            <span>Sensitive-record clearance (`can_access_sensitive_clinical`) is required to view or record confidential Family Planning services.</span>
          </div>
        ) : (
          <div className="mt-4 space-y-4">
            {fpState.message && (
              <p className="rounded-xl bg-soft px-4 py-2 text-xs font-semibold text-berry">{fpState.message}</p>
            )}
            <form action={fpAction} className="grid grid-cols-1 gap-3 rounded-2xl border border-line bg-warm p-4 text-xs sm:grid-cols-4">
              <select name="patient_id" required defaultValue="" className="h-10 rounded-xl border border-line bg-white px-3">
                <option value="" disabled>
                  Select patient *
                </option>
                {femalePatients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.patient_number} · {p.full_name}
                  </option>
                ))}
              </select>
              <select name="method_category" required defaultValue="implant" className="h-10 rounded-xl border border-line bg-white px-3">
                <option value="implant">Subdermal Implant</option>
                <option value="injectable">Injectable Contraceptive</option>
                <option value="oral_pills">Oral Pills</option>
                <option value="iud">IUD</option>
                <option value="barrier_condoms">Barrier / Condoms</option>
                <option value="natural_counselling">Counselling Only</option>
              </select>
              <select name="acceptor_type" defaultValue="new" className="h-10 rounded-xl border border-line bg-white px-3">
                <option value="new">New Acceptor</option>
                <option value="revisit">Revisit</option>
                <option value="method_switch">Method Switch</option>
              </select>
              <button type="submit" disabled={fpPending} className="h-10 cursor-pointer rounded-full bg-berry px-4 font-semibold text-white">
                {fpPending ? "Saving…" : "Save Confidential Record"}
              </button>
            </form>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {fpData.results.map((fp) => (
                <div key={fp.id} className="rounded-2xl border border-line bg-warm p-3.5 text-xs">
                  <p className="font-bold text-ink">
                    {fp.patient_name} ({fp.patient_number}) — {fp.method_label}
                  </p>
                  <p className="mt-0.5 text-muted">
                    {fp.visit_date} · {fp.acceptor_type} · Recorded by {fp.recorded_by_name}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
