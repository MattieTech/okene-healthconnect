"use client";

import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  Baby,
  CalendarClock,
  FileCheck2,
  FlaskConical,
  HeartPulse,
  Lock,
  Pill,
  Plus,
  Send,
  ShieldAlert,
  Stethoscope,
  UserCog,
} from "lucide-react";
import { DigitalPatientCard } from "@/components/patients/digital-patient-card";
import {
  addPatientAllergyAction,
  addPatientContactAction,
  addPatientMedicalHistoryAction,
  updatePatientDemographicsAction,
  type PatientMutationState,
} from "@/lib/patients/actions";
import type { PatientEhrRecord } from "@/lib/patients/types";

export function EhrRecordView({
  record,
  canEditDemographics,
  canAuthorClinical,
}: {
  record: PatientEhrRecord;
  canEditDemographics: boolean;
  canAuthorClinical: boolean;
}) {
  const [showEditBio, setShowEditBio] = useState(false);
  const [showAddContact, setShowAddContact] = useState(false);
  const [showAddAllergy, setShowAddAllergy] = useState(false);
  const [showAddHistory, setShowAddHistory] = useState(false);

  const boundUpdateBio = updatePatientDemographicsAction.bind(null, record.id);
  const boundAddContact = addPatientContactAction.bind(null, record.id);
  const boundAddAllergy = addPatientAllergyAction.bind(null, record.id);
  const boundAddHistory = addPatientMedicalHistoryAction.bind(null, record.id);

  const [bioState, bioAction, bioPending] = useActionState<PatientMutationState, FormData>(boundUpdateBio, { status: "idle" });
  const [contactState, contactAction, contactPending] = useActionState<PatientMutationState, FormData>(boundAddContact, { status: "idle" });
  const [allergyState, allergyAction, allergyPending] = useActionState<PatientMutationState, FormData>(boundAddAllergy, { status: "idle" });
  const [historyState, historyAction, historyPending] = useActionState<PatientMutationState, FormData>(boundAddHistory, { status: "idle" });

  const clinical = record.clinical_summary;

  return (
    <div className="space-y-6">
      <ActionToastFeedback state={bioState} successTitle="Patient Bio Updated" />
      <ActionToastFeedback state={contactState} successTitle="Contact Added" />
      <ActionToastFeedback state={allergyState} successTitle="Allergy Recorded" />
      <ActionToastFeedback state={historyState} successTitle="Medical History Added" />
      {record.is_synthetic_demo && (
        <div className="flex items-center gap-2 rounded-2xl border border-amber-200 bg-amber-50/90 px-4 py-2.5 text-xs font-semibold text-amber-950 print:hidden">
          <FlaskConical className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
          SYNTHETIC DEMONSTRATION PATIENT RECORD — No real patient PII (NDPA 2023 compliant).
        </div>
      )}

      {/* Critical Allergy & Preventive Recommendation Alert Banners (Clinical Roles & Patient) */}
      {clinical && (clinical.allergies.length > 0 || clinical.preventive_alerts.length > 0) && (
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2 print:hidden">
          {clinical.allergies.length > 0 && (
            <div className="rounded-2xl border-2 border-berry/40 bg-soft p-5">
              <div className="flex items-center gap-2 text-sm font-extrabold text-berry">
                <AlertOctagon className="size-5 shrink-0" aria-hidden="true" />
                <h2>Active Clinical Allergies ({clinical.allergies.length})</h2>
              </div>
              <ul className="mt-3 space-y-2">
                {clinical.allergies.map((al) => (
                  <li key={al.id} className="rounded-xl border border-berry/20 bg-white p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-ink">{al.allergen}</span>
                      <span className="rounded-full bg-blush px-2.5 py-0.5 font-bold text-berry uppercase">
                        {al.severity.replace("_", " ")}
                      </span>
                    </div>
                    <p className="mt-1 text-muted">Reaction: {al.reaction}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {clinical.preventive_alerts.length > 0 && (
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-5 text-amber-950">
              <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
                <AlertTriangle className="size-5 shrink-0 text-amber-700" aria-hidden="true" />
                <h2>Rule-Based Preventive Care Alerts ({clinical.preventive_alerts.length})</h2>
              </div>
              <ul className="mt-3 space-y-2">
                {clinical.preventive_alerts.map((pa) => (
                  <li key={pa.id} className="rounded-xl border border-amber-200 bg-white p-3 text-xs">
                    <p className="font-bold text-ink">{pa.title}</p>
                    <p className="mt-1 text-muted">{pa.trigger_evidence}</p>
                    <p className="mt-1.5 font-semibold text-berry">{pa.recommended_action}</p>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {/* Printable Digital Patient Identification Card */}
      <DigitalPatientCard record={record} />

      {/* Demographics, Contacts & NDPA Consents */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft print:hidden sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-ink">Patient Details, Contacts &amp; Consent</h2>
            <p className="text-xs text-muted">
              All record updates are recorded in the clinic activity log.
            </p>
          </div>
          {canEditDemographics && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowEditBio((v) => !v)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-3.5 text-xs font-semibold text-ink hover:border-accent/40 hover:bg-soft hover:text-berry"
              >
                <UserCog className="size-3.5" /> {showEditBio ? "Close Edit" : "Edit Demographics"}
              </button>
              <button
                type="button"
                onClick={() => setShowAddContact((v) => !v)}
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-3.5 text-xs font-semibold text-ink hover:border-accent/40 hover:bg-soft hover:text-berry"
              >
                <Plus className="size-3.5" /> Add Contact / Caregiver
              </button>
            </div>
          )}
        </div>

        {bioState.message && (
          <p className="mt-3 rounded-xl bg-soft px-3.5 py-2 text-xs font-semibold text-berry">{bioState.message}</p>
        )}

        {showEditBio && canEditDemographics && (
          <form action={bioAction} className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-line bg-warm p-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-ink">Phone Number</label>
              <input
                name="phone"
                defaultValue={record.phone}
                className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Ward in Okene</label>
              <input
                name="ward"
                defaultValue={record.ward}
                className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Address / Landmark</label>
              <input
                name="address"
                defaultValue={record.address}
                className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Blood Group</label>
              <select
                name="blood_group"
                defaultValue={record.blood_group}
                className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm"
              >
                <option value="">Pending</option>
                {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Genotype</label>
              <select
                name="genotype"
                defaultValue={record.genotype}
                className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm"
              >
                <option value="">Pending</option>
                {["AA", "AS", "AC", "SS", "SC"].map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Preferred Language</label>
              <select
                name="preferred_language"
                defaultValue={record.preferred_language}
                className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm"
              >
                <option value="en">English</option>
                <option value="ebira">Ebira &amp; English</option>
              </select>
            </div>
            <div className="flex items-center justify-between sm:col-span-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  name="is_vulnerable_priority"
                  defaultChecked={record.is_vulnerable_priority}
                  className="size-4 accent-berry"
                />
                Vulnerable Priority Queue Handling
              </label>
              <button
                type="submit"
                disabled={bioPending}
                className="inline-flex h-10 cursor-pointer items-center rounded-full bg-berry px-5 text-xs font-semibold text-white hover:bg-berry-dark"
              >
                {bioPending ? "Saving Audit Record…" : "Save Audited Update"}
              </button>
            </div>
          </form>
        )}

        {showAddContact && canEditDemographics && (
          <form action={contactAction} className="mt-5 grid grid-cols-1 gap-4 rounded-2xl border border-line bg-warm p-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-ink">Contact Type</label>
              <select name="contact_type" className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm">
                <option value="next_of_kin">Next of Kin</option>
                <option value="caregiver">Caregiver</option>
                <option value="emergency">Emergency Contact</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Full Name *</label>
              <input name="full_name" required className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Relationship *</label>
              <input name="relationship" required placeholder="e.g. Mother" className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink">Phone *</label>
              <input name="phone" required placeholder="0803 123 4567" className="mt-1 h-10 w-full rounded-xl border border-line bg-white px-3 text-sm" />
            </div>
            <div className="flex items-center justify-between sm:col-span-4">
              {contactState.message ? (
                <span className="text-xs font-semibold text-berry">{contactState.message}</span>
              ) : (
                <span />
              )}
              <button
                type="submit"
                disabled={contactPending}
                className="inline-flex h-10 cursor-pointer items-center rounded-full bg-berry px-5 text-xs font-semibold text-white hover:bg-berry-dark"
              >
                {contactPending ? "Saving…" : "Save Contact"}
              </button>
            </div>
          </form>
        )}

        <div className="mt-5 grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div>
            <h3 className="text-xs font-bold tracking-wider text-muted uppercase">
              Registered Contacts &amp; Caregivers ({record.contacts.length})
            </h3>
            {record.contacts.length === 0 ? (
              <p className="mt-2 text-xs text-muted">No emergency or caregiver contacts recorded yet.</p>
            ) : (
              <ul className="mt-2.5 space-y-2">
                {record.contacts.map((c) => (
                  <li key={c.id} className="rounded-xl border border-line bg-warm p-3 text-xs">
                    <span className="font-bold text-ink">{c.full_name}</span>{" "}
                    <span className="text-muted">
                      ({c.relationship} · {c.contact_type.replace(/_/g, " ")})
                    </span>
                    <p className="mt-0.5 font-mono text-berry">{c.phone}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div>
            <h3 className="text-xs font-bold tracking-wider text-muted uppercase">
              NDPA 2023 Informed Consent Ledger ({record.consents.length})
            </h3>
            <ul className="mt-2.5 space-y-2">
              {record.consents.map((cs) => (
                <li key={cs.id} className="flex items-center justify-between rounded-xl border border-line bg-warm p-3 text-xs">
                  <span className="flex items-center gap-2 font-medium text-ink">
                    <FileCheck2 className="size-4 text-accent" />
                    {cs.consent_label}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">
                    {cs.granted ? "Granted" : "Revoked"}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Role-Based Clinical Boundary Notice for Non-Clinical Roles */}
      {!record.clinical_access_granted && (
        <section className="flex items-start gap-3.5 rounded-3xl border border-line bg-white p-6 shadow-soft print:hidden">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-soft text-berry">
            <Lock className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-base font-bold text-ink">Clinical Notes Restricted to Care Team</h2>
            <p className="mt-1 text-xs leading-relaxed text-muted">
              To protect patient privacy, clinical consultation notes and diagnoses are visible only to authorised
              doctors and nurses. Your role can manage patient details, QR cards, contacts, and appointments.
            </p>
          </div>
        </section>
      )}

      {/* Longitudinal Clinical EHR Sections (Clinicians, Nurses/Midwives & Patient Portal) */}
      {clinical && (
        <div className="space-y-6 print:hidden">
          {/* Medical History & Allergy Authoring Bar */}
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <HeartPulse className="size-5 text-berry" aria-hidden="true" />
                <h2 className="text-lg font-bold text-ink">Medical History, Allergies &amp; Existing Conditions</h2>
              </div>
              {canAuthorClinical && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddAllergy((v) => !v)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-3.5 text-xs font-semibold text-berry hover:bg-soft"
                  >
                    <ShieldAlert className="size-3.5" /> Record Allergy
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddHistory((v) => !v)}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-semibold text-white hover:bg-berry-dark"
                  >
                    <Plus className="size-3.5" /> Add Medical History
                  </button>
                </div>
              )}
            </div>

            {(allergyState.message || historyState.message) && (
              <p className="mt-3 rounded-xl bg-soft px-3.5 py-2 text-xs font-semibold text-berry">
                {allergyState.message || historyState.message}
              </p>
            )}

            {showAddAllergy && canAuthorClinical && (
              <form action={allergyAction} className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-line bg-warm p-4 sm:grid-cols-4">
                <input
                  name="allergen"
                  required
                  placeholder="Allergen (e.g. Sulfonamides) *"
                  className="h-10 rounded-xl border border-line bg-white px-3 text-sm"
                />
                <select name="category" className="h-10 rounded-xl border border-line bg-white px-3 text-sm">
                  <option value="drug">Drug / Medication</option>
                  <option value="food">Food</option>
                  <option value="vaccine">Vaccine</option>
                  <option value="environmental">Environmental</option>
                </select>
                <select name="severity" defaultValue="severe" className="h-10 rounded-xl border border-line bg-white px-3 text-sm">
                  <option value="mild">Mild</option>
                  <option value="moderate">Moderate</option>
                  <option value="severe">Severe</option>
                  <option value="life_threatening">Life-Threatening</option>
                </select>
                <input
                  name="reaction"
                  required
                  placeholder="Clinical reaction *"
                  className="h-10 rounded-xl border border-line bg-white px-3 text-sm"
                />
                <div className="flex justify-end sm:col-span-4">
                  <button
                    type="submit"
                    disabled={allergyPending}
                    className="inline-flex h-9 cursor-pointer items-center rounded-full bg-berry px-4 text-xs font-semibold text-white"
                  >
                    {allergyPending ? "Saving…" : "Save Clinical Allergy"}
                  </button>
                </div>
              </form>
            )}

            {showAddHistory && canAuthorClinical && (
              <form action={historyAction} className="mt-4 grid grid-cols-1 gap-3 rounded-2xl border border-line bg-warm p-4 sm:grid-cols-4">
                <input
                  name="condition_name"
                  required
                  placeholder="Condition (e.g. Type 2 Diabetes) *"
                  className="h-10 rounded-xl border border-line bg-white px-3 text-sm"
                />
                <select name="category" className="h-10 rounded-xl border border-line bg-white px-3 text-sm">
                  <option value="chronic">Chronic NCD</option>
                  <option value="communicable">Communicable Disease</option>
                  <option value="obstetric">Obstetric / Maternal</option>
                  <option value="surgical">Surgical History</option>
                  <option value="family">Family History</option>
                </select>
                <select name="status" className="h-10 rounded-xl border border-line bg-white px-3 text-sm">
                  <option value="active">Active — Monitoring</option>
                  <option value="controlled">Controlled</option>
                  <option value="resolved">Resolved</option>
                </select>
                <select name="sensitivity_level" className="h-10 rounded-xl border border-line bg-white px-3 text-sm">
                  <option value="standard">Standard Clinical Access</option>
                  {record.sensitive_access_granted && (
                    <option value="restricted">Restricted Sensitive Access</option>
                  )}
                </select>
                <input
                  name="notes"
                  placeholder="Clinical background / regimen notes"
                  className="h-10 rounded-xl border border-line bg-white px-3 text-sm sm:col-span-3"
                />
                <button
                  type="submit"
                  disabled={historyPending}
                  className="inline-flex h-10 cursor-pointer items-center justify-center rounded-full bg-berry px-4 text-xs font-semibold text-white"
                >
                  {historyPending ? "Saving…" : "Save Condition"}
                </button>
              </form>
            )}

            <div className="mt-4">
              {clinical.medical_histories.length === 0 ? (
                <p className="text-xs text-muted">No chronic or historical conditions recorded yet.</p>
              ) : (
                <ul className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {clinical.medical_histories.map((mh) => (
                    <li key={mh.id} className="rounded-2xl border border-line bg-warm p-4 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-ink">{mh.condition_name}</span>
                        <span className="rounded-full bg-white px-2.5 py-0.5 font-semibold text-berry capitalize">
                          {mh.status}
                        </span>
                      </div>
                      <p className="mt-1 text-muted capitalize">
                        Category: {mh.category}
                        {mh.sensitivity_level === "restricted" ? " · Restricted Confidential" : ""}
                      </p>
                      {mh.notes && <p className="mt-1.5 text-ink/85">{mh.notes}</p>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          {/* Consultation & Treatment History */}
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7">
            <div className="flex items-center gap-2.5">
              <Stethoscope className="size-5 text-berry" aria-hidden="true" />
              <h2 className="text-lg font-bold text-ink">
                Longitudinal Consultations, Vitals &amp; Diagnoses ({clinical.visits.length})
              </h2>
            </div>

            {clinical.visits.length === 0 ? (
              <p className="mt-3 text-xs text-muted">No clinical consultation visits recorded yet.</p>
            ) : (
              <div className="mt-4 space-y-4">
                {clinical.visits.map((v) => (
                  <article key={v.id} className="rounded-2xl border border-line bg-warm p-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-berry">{v.visit_number}</span>
                        <span className="ml-2 rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-ink capitalize">
                          {v.visit_type.replace(/_/g, " ")}
                        </span>
                      </div>
                      <span className="text-xs text-muted">
                        {new Date(v.consultation_started_at).toLocaleDateString()} · {v.facility_name} ·{" "}
                        {v.attending_staff_name}
                      </span>
                    </div>

                    <p className="mt-3 text-sm font-semibold text-ink">Complaint: {v.chief_complaint}</p>
                    {v.clinical_assessment && (
                      <p className="mt-1 text-xs text-muted">Assessment: {v.clinical_assessment}</p>
                    )}
                    {v.treatment_plan && (
                      <p className="mt-1 text-xs text-ink/90">Plan: {v.treatment_plan}</p>
                    )}

                    {v.vital_signs.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {v.vital_signs.map((vs) => (
                          <span
                            key={vs.id}
                            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1 text-xs font-medium text-ink"
                          >
                            <Activity className="size-3.5 text-accent" />
                            {vs.systolic_bp && vs.diastolic_bp ? `BP ${vs.systolic_bp}/${vs.diastolic_bp} mmHg` : ""}
                            {vs.temperature_c ? ` · ${vs.temperature_c}°C` : ""}
                            {vs.weight_kg ? ` · ${vs.weight_kg} kg` : ""}
                          </span>
                        ))}
                      </div>
                    )}

                    {v.diagnoses.length > 0 && (
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {v.diagnoses.map((d) => (
                          <li
                            key={d.id}
                            className="rounded-xl bg-blush px-3 py-1 text-xs font-bold text-berry"
                          >
                            {d.icd_code ? `[${d.icd_code}] ` : ""}
                            {d.title} ({d.certainty})
                          </li>
                        ))}
                      </ul>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* Maternal/ANC, Child Immunisations, Prescriptions & Referrals Summary Grid */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
              <div className="flex items-center gap-2 text-base font-bold text-ink">
                <Baby className="size-5 text-berry" />
                <h2>Maternal ANC &amp; Child Immunisations</h2>
              </div>
              <div className="mt-4 space-y-3 text-xs">
                {clinical.anc_episodes.map((anc) => (
                  <div key={anc.id} className="rounded-2xl border border-line bg-warm p-3.5">
                    <div className="flex items-center justify-between font-bold text-ink">
                      <span>
                        ANC Episode (G{anc.gravida}P{anc.para}) · {anc.visits_count} contacts
                      </span>
                      <span className="rounded-full bg-blush px-2.5 py-0.5 text-berry uppercase">
                        {anc.risk_level} risk
                      </span>
                    </div>
                    <p className="mt-1 text-muted">
                      LMP: {anc.lmp_date} · Estimated Delivery (EDD): {anc.edd_date}
                    </p>
                  </div>
                ))}

                {clinical.immunisations.map((im) => (
                  <div key={im.id} className="flex items-center justify-between rounded-2xl border border-line bg-warm p-3.5">
                    <div>
                      <p className="font-bold text-ink">
                        {im.vaccine_name} ({im.milestone_label})
                      </p>
                      <p className="text-muted">Due: {im.due_date}</p>
                    </div>
                    <span
                      className={
                        im.status === "overdue"
                          ? "rounded-full bg-blush px-2.5 py-0.5 font-bold text-berry uppercase"
                          : "rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700 uppercase"
                      }
                    >
                      {im.status}
                    </span>
                  </div>
                ))}

                {clinical.anc_episodes.length === 0 && clinical.immunisations.length === 0 && (
                  <p className="text-muted">No maternal ANC or childhood NPI vaccine records attached to this profile.</p>
                )}
              </div>
            </section>

            <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
              <div className="flex items-center gap-2 text-base font-bold text-ink">
                <Pill className="size-5 text-berry" />
                <h2>Prescriptions, Lab Tests &amp; Referrals</h2>
              </div>
              <div className="mt-4 space-y-3 text-xs">
                {clinical.prescriptions.map((rx) => (
                  <div key={rx.id} className="rounded-2xl border border-line bg-warm p-3.5">
                    <div className="flex items-center justify-between font-bold text-ink">
                      <span>Prescription · {rx.prescribed_by_name}</span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-berry capitalize">{rx.status}</span>
                    </div>
                    <ul className="mt-1.5 space-y-1 text-muted">
                      {rx.items.map((it, idx) => (
                        <li key={idx}>
                          {it.drug_name} — {it.dosage_instruction}, {it.frequency} ({it.duration_days}d)
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}

                {clinical.referrals.map((rf) => (
                  <div key={rf.id} className="rounded-2xl border border-berry/25 bg-soft p-3.5">
                    <div className="flex items-center justify-between font-bold text-berry">
                      <span className="inline-flex items-center gap-1">
                        <Send className="size-3.5" /> {rf.referral_number}
                      </span>
                      <span className="uppercase">{rf.urgency}</span>
                    </div>
                    <p className="mt-1 font-semibold text-ink">
                      {rf.source_facility_name} → {rf.destination_facility_name}
                    </p>
                    <p className="mt-0.5 text-muted">{rf.provisional_diagnosis}</p>
                  </div>
                ))}

                {clinical.prescriptions.length === 0 &&
                  clinical.lab_requests.length === 0 &&
                  clinical.referrals.length === 0 && (
                    <p className="text-muted">No prescriptions, laboratory requests, or referrals recorded yet.</p>
                  )}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* Appointments History */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft print:hidden sm:p-7">
        <div className="flex items-center gap-2.5">
          <CalendarClock className="size-5 text-berry" aria-hidden="true" />
          <h2 className="text-lg font-bold text-ink">Appointments &amp; Queue History ({record.appointments.length})</h2>
        </div>
        {record.appointments.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No scheduled or walk-in queue entries yet.</p>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {record.appointments.map((apt) => (
              <div key={apt.id} className="flex items-center justify-between rounded-2xl border border-line bg-warm p-4 text-xs">
                <div>
                  <p className="font-bold text-ink">{apt.service_name}</p>
                  <p className="mt-0.5 text-muted">
                    {apt.scheduled_date}
                    {apt.scheduled_time ? ` at ${apt.scheduled_time}` : ""} · {apt.facility_name}
                  </p>
                </div>
                <div className="text-right">
                  {apt.queue_token && (
                    <span className="block font-mono text-sm font-extrabold text-berry">{apt.queue_token}</span>
                  )}
                  <span className="mt-0.5 inline-block rounded-full bg-white px-2.5 py-0.5 font-semibold text-ink capitalize">
                    {apt.status.replace(/_/g, " ")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
