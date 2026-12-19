"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { Activity, AlertTriangle, ChevronDown, ChevronUp, HeartPulse, Pill, Stethoscope } from "lucide-react";
import type { AppointmentItem } from "@/lib/appointments/types";
import {
  recordConsultationAction,
  recordVitalSignsAction,
  type ClinicalActionState,
} from "@/lib/consultations/actions";
import type { FormularyDrug, VisitItem, VitalSignItem } from "@/lib/consultations/types";
import type { PatientListItem } from "@/lib/patients/types";

const DISEASE_CATEGORY_OPTIONS = [
  { value: "malaria", label: "Malaria" },
  { value: "hypertension", label: "Hypertension" },
  { value: "diabetes", label: "Diabetes Mellitus" },
  { value: "tuberculosis", label: "Tuberculosis" },
  { value: "respiratory_infection", label: "Respiratory Infection" },
  { value: "diarrhoeal_disease", label: "Diarrhoeal Disease" },
  { value: "hiv_related", label: "HIV/AIDS-Related Services (Restricted)" },
  { value: "maternal_condition", label: "Maternal / Obstetric Condition" },
  { value: "nutritional", label: "Nutritional Disorder" },
  { value: "other", label: "Other Primary Care Condition" },
] as const;

export function ClinicalConsultationWorkspace({
  patients,
  queueAppointments,
  drugs,
  visits,
  recentVitals,
  canAuthorConsultations,
}: {
  patients: PatientListItem[];
  queueAppointments: AppointmentItem[];
  drugs: FormularyDrug[];
  visits: VisitItem[];
  recentVitals: VitalSignItem[];
  canAuthorConsultations: boolean;
}) {
  const [showVitalsForm, setShowVitalsForm] = useState(!canAuthorConsultations);
  const [showConsultForm, setShowConsultForm] = useState(canAuthorConsultations);

  const [vitalState, vitalAction, vitalPending] = useActionState<ClinicalActionState, FormData>(recordVitalSignsAction, { status: "idle" });
  const [consultState, consultAction, consultPending] = useActionState<ClinicalActionState, FormData>(recordConsultationAction, { status: "idle" });

  return (
    <div className="space-y-6">
      <ActionToastFeedback state={vitalState} successTitle="Vital Signs Recorded" />
      <ActionToastFeedback state={consultState} successTitle="Consultation Saved" />
      {/* 1. Triage Vital Signs Capture (Nurses/Midwives & Clinicians) */}
      <section data-tour="consultations-workspace" className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-blush text-berry">
              <HeartPulse className="size-5" aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-base font-bold text-ink">Record Vital Signs &amp; Threshold Screening</h2>
              <p className="text-xs text-muted">
                Automatically flags elevated blood pressure, fever, hypoxia, or hyperglycaemia for clinical review.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowVitalsForm((v) => !v)}
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-4 text-xs font-semibold text-berry hover:bg-soft"
          >
            {showVitalsForm ? "Hide Vitals Form" : "Record Vital Signs"}
            {showVitalsForm ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
          </button>
        </div>

        {vitalState.message && (
          <p
            role="status"
            className={`mt-4 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
              vitalState.status === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-accent/40 bg-soft text-berry"
            }`}
          >
            {vitalState.message}
          </p>
        )}

        {showVitalsForm && (
          <form action={vitalAction} className="mt-5 grid grid-cols-2 gap-3 border-t border-line pt-5 sm:grid-cols-5">
            <div className="col-span-2 sm:col-span-2">
              <label className="block text-xs font-semibold text-ink">Patient *</label>
              <select
                name="patient_id"
                required
                defaultValue=""
                className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs text-ink"
              >
                <option value="" disabled>
                  Select patient
                </option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.patient_number} · {p.full_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Systolic BP (mmHg)</label>
              <input name="systolic_bp" type="number" placeholder="120" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Diastolic BP (mmHg)</label>
              <input name="diastolic_bp" type="number" placeholder="80" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Temp (°C)</label>
              <input name="temperature_c" type="number" step="0.1" placeholder="36.8" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Pulse (bpm)</label>
              <input name="pulse_bpm" type="number" placeholder="76" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Weight (kg)</label>
              <input name="weight_kg" type="number" step="0.1" placeholder="65.0" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Height (cm)</label>
              <input name="height_cm" type="number" step="0.1" placeholder="168" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Glucose (mmol/L)</label>
              <input name="blood_glucose_mmol" type="number" step="0.1" placeholder="5.4" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Glucose Type</label>
              <select name="glucose_context" defaultValue="random" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs">
                <option value="random">Random</option>
                <option value="fasting">Fasting</option>
              </select>
            </div>
            <div className="col-span-2 flex justify-end sm:col-span-5">
              <button
                type="submit"
                disabled={vitalPending}
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-berry px-5 text-xs font-semibold text-white hover:bg-berry-dark disabled:opacity-60"
              >
                <Activity className="size-4" />
                {vitalPending ? "Evaluating & Saving…" : "Save Vital Signs"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* 2. Clinician Outpatient Consultation, Diagnosis & Prescribing Form */}
      {canAuthorConsultations && (
        <section className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-blush text-berry">
                <Stethoscope className="size-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">Document Clinical Consultation, Diagnosis &amp; Prescription</h2>
                <p className="text-xs text-muted">
                  Links directly to the queue appointment, longitudinal EHR, disease registers, and pharmacy queue.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowConsultForm((v) => !v)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-semibold text-white hover:bg-berry"
            >
              {showConsultForm ? "Hide Consultation Form" : "New Clinical Consultation"}
              {showConsultForm ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>
          </div>

          {consultState.message && (
            <p
              role="status"
              className={`mt-4 rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                consultState.status === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : "border-accent/40 bg-soft text-berry"
              }`}
            >
              {consultState.message}
            </p>
          )}

          {showConsultForm && (
            <form action={consultAction} className="mt-5 space-y-5 border-t border-line pt-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-semibold text-ink">Patient *</label>
                  <select name="patient_id" required defaultValue="" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs">
                    <option value="" disabled>
                      Select patient
                    </option>
                    {patients.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.patient_number} · {p.full_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink">Active Queue Appointment (Optional)</label>
                  <select name="appointment_id" defaultValue="" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs">
                    <option value="">Standalone / Unlinked Visit</option>
                    {queueAppointments.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.queue_token || a.scheduled_date} · {a.patient_name} ({a.service_name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-ink">Visit Type &amp; Privacy</label>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <select name="visit_type" defaultValue="outpatient" className="h-10 rounded-xl border border-line bg-warm px-2 text-xs">
                      <option value="outpatient">Outpatient</option>
                      <option value="chronic_review">Chronic Review</option>
                      <option value="emergency">Emergency</option>
                      <option value="telehealth">Telehealth</option>
                    </select>
                    <select name="sensitivity_level" defaultValue="standard" className="h-10 rounded-xl border border-line bg-warm px-2 text-xs">
                      <option value="standard">Standard EHR</option>
                      <option value="restricted">Restricted Sensitive</option>
                    </select>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-ink">Presenting Complaint *</label>
                  <textarea
                    name="chief_complaint"
                    required
                    rows={2}
                    placeholder="Symptoms, duration, and primary patient concern"
                    className="mt-1 w-full rounded-xl border border-line bg-warm p-3 text-xs focus:border-accent focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Physical Examination &amp; Clinical Assessment</label>
                  <textarea
                    name="clinical_assessment"
                    rows={2}
                    placeholder="Objective clinical findings and working assessment"
                    className="mt-1 w-full rounded-xl border border-line bg-warm p-3 text-xs focus:border-accent focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Inline Vitals (Optional) */}
              <div className="rounded-2xl border border-line bg-warm p-4">
                <p className="text-xs font-bold text-berry uppercase">Inline Consultation Vitals (Optional)</p>
                <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-6">
                  <input name="systolic_bp" type="number" placeholder="Sys BP" className="h-9 rounded-lg border border-line bg-white px-2.5 text-xs" />
                  <input name="diastolic_bp" type="number" placeholder="Dia BP" className="h-9 rounded-lg border border-line bg-white px-2.5 text-xs" />
                  <input name="temperature_c" type="number" step="0.1" placeholder="Temp °C" className="h-9 rounded-lg border border-line bg-white px-2.5 text-xs" />
                  <input name="pulse_bpm" type="number" placeholder="Pulse" className="h-9 rounded-lg border border-line bg-white px-2.5 text-xs" />
                  <input name="blood_glucose_mmol" type="number" step="0.1" placeholder="Glucose mmol/L" className="h-9 rounded-lg border border-line bg-white px-2.5 text-xs" />
                  <select name="glucose_context" defaultValue="random" className="h-9 rounded-lg border border-line bg-white px-2 text-xs">
                    <option value="random">Random Glu</option>
                    <option value="fasting">Fasting Glu</option>
                  </select>
                </div>
              </div>

              {/* Diagnosis & Chronic Disease Registration */}
              <div className="rounded-2xl border border-line bg-warm p-4">
                <p className="text-xs font-bold text-berry uppercase">Diagnosis &amp; Disease Register Entry</p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-4">
                  <select name="disease_category" defaultValue="malaria" className="h-10 rounded-xl border border-line bg-white px-2.5 text-xs">
                    {DISEASE_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <input name="diagnosis_title" placeholder="Diagnosis title (e.g. Uncomplicated Malaria)" className="h-10 rounded-xl border border-line bg-white px-3 text-xs sm:col-span-2" />
                  <input name="icd_code" placeholder="ICD-10 (e.g. B54, I10)" className="h-10 rounded-xl border border-line bg-white px-3 text-xs" />
                  <select name="certainty" defaultValue="confirmed" className="h-10 rounded-xl border border-line bg-white px-2.5 text-xs">
                    <option value="confirmed">Confirmed Diagnosis</option>
                    <option value="provisional">Provisional</option>
                  </select>
                  <select name="medication_adherence" defaultValue="" className="h-10 rounded-xl border border-line bg-white px-2.5 text-xs">
                    <option value="">Adherence (if chronic)</option>
                    <option value="good">Good Adherence</option>
                    <option value="fair">Fair Adherence</option>
                    <option value="poor">Poor Adherence — Needs Support</option>
                  </select>
                  <label className="inline-flex items-center gap-2 rounded-xl border border-line bg-white px-3 text-xs font-semibold text-ink sm:col-span-2">
                    <input type="checkbox" name="is_chronic_enrolled" className="size-4 accent-berry" />
                    Enroll in Continuous Chronic Monitoring Registry
                  </label>
                </div>
              </div>

              {/* Electronic Prescription Item (Optional) */}
              <div className="rounded-2xl border border-line bg-warm p-4">
                <p className="flex items-center gap-1.5 text-xs font-bold text-berry uppercase">
                  <Pill className="size-3.5" /> Electronic Prescription Order (Optional — Routes to Pharmacy)
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-5">
                  <select name="rx_drug_id" defaultValue="" className="h-10 rounded-xl border border-line bg-white px-2.5 text-xs sm:col-span-2">
                    <option value="">No medication prescribed</option>
                    {drugs.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.display_label}
                      </option>
                    ))}
                  </select>
                  <input name="rx_dosage" placeholder="Dosage (e.g. 1 tab)" className="h-10 rounded-xl border border-line bg-white px-3 text-xs" />
                  <input name="rx_frequency" placeholder="Freq (e.g. BD / OD)" className="h-10 rounded-xl border border-line bg-white px-3 text-xs" />
                  <input name="rx_quantity" type="number" min={1} placeholder="Total Qty" className="h-10 rounded-xl border border-line bg-white px-3 text-xs" />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-ink">Treatment Plan &amp; Counselling</label>
                  <input name="treatment_plan" placeholder="Follow-up instructions & lifestyle guidance" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Next Review / Follow-Up Date</label>
                  <input name="follow_up_date" type="date" className="mt-1 h-10 w-full rounded-xl border border-line bg-warm px-3 text-xs" />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                  <input type="checkbox" name="complete_appointment" defaultChecked className="size-4 accent-berry" />
                  Mark linked queue appointment completed &amp; log consultation end timestamp
                </label>

                <button
                  type="submit"
                  disabled={consultPending}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-berry px-6 text-sm font-semibold text-white shadow-soft hover:bg-berry-dark disabled:opacity-60"
                >
                  <Stethoscope className="size-4" />
                  {consultPending ? "Saving Consultation…" : "Save Clinical Encounter"}
                </button>
              </div>
            </form>
          )}
        </section>
      )}

      {/* 3. Recent Vitals & Clinical Encounters */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Recent Vital Sign Observations ({recentVitals.length})</h2>
          <div className="mt-4 space-y-3">
            {recentVitals.slice(0, 8).map((vs) => (
              <div key={vs.id} className="rounded-2xl border border-line bg-warm p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <Link href={`/patients/${vs.patient}`} className="font-bold text-ink hover:text-berry">
                    {vs.patient_name}
                  </Link>
                  {vs.is_abnormal && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-blush px-2 py-0.5 text-[0.65rem] font-bold text-berry">
                      <AlertTriangle className="size-3" /> Abnormal
                    </span>
                  )}
                </div>
                <p className="mt-1 text-muted">
                  {vs.systolic_bp && vs.diastolic_bp ? `BP ${vs.systolic_bp}/${vs.diastolic_bp} mmHg` : ""}
                  {vs.temperature_c ? ` · ${vs.temperature_c}°C` : ""}
                  {vs.blood_glucose_mmol ? ` · Glu ${vs.blood_glucose_mmol} mmol/L` : ""}
                </p>
                {vs.abnormal_flags.length > 0 && (
                  <p className="mt-1 font-semibold text-berry">{vs.abnormal_flags.join(" · ")}</p>
                )}
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft lg:col-span-7">
          <h2 className="text-base font-bold text-ink">Recent Clinical Consultations ({visits.length})</h2>
          <div className="mt-4 space-y-3">
            {visits.slice(0, 8).map((v) => (
              <article key={v.id} className="rounded-2xl border border-line bg-warm p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-berry">{v.visit_number}</span>
                    <span className="ml-2 rounded-full bg-white px-2.5 py-0.5 font-semibold text-ink">
                      {v.visit_type_label}
                    </span>
                  </div>
                  <span className="text-muted">
                    {new Date(v.consultation_started_at).toLocaleDateString()} · {v.attending_staff_name}
                  </span>
                </div>
                <Link href={`/patients/${v.patient}`} className="mt-1.5 inline-block text-sm font-bold text-ink hover:text-berry">
                  {v.patient_name} ({v.patient_number})
                </Link>
                <p className="mt-1 text-ink/90">{v.chief_complaint}</p>
                {v.diagnoses.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {v.diagnoses.map((d) => (
                      <span key={d.id} className="rounded-full bg-blush px-2.5 py-0.5 font-bold text-berry">
                        {d.title}
                      </span>
                    ))}
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
