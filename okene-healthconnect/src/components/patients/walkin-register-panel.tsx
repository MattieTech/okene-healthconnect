"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { AlertTriangle, ChevronDown, ChevronUp, ExternalLink, UserPlus } from "lucide-react";
import {
  registerWalkInPatientAction,
  type PatientMutationState,
} from "@/lib/patients/actions";

const OKENE_WARDS = [
  "Okene Eba / Agassa",
  "Obehira-Uvete",
  "Bariki",
  "Upogoro Odenku",
  "Abuga Ozuja / Okengwe",
  "Lafia / Obessa",
  "Otutu",
  "Orietesu",
  "Obehira-Eba",
  "Idoji",
  "Onyukoko",
] as const;

export function WalkInRegisterPanel({ canRecordClinical }: { canRecordClinical: boolean }) {
  const [open, setOpen] = useState(false);
  const [confirmDuplicateOverride, setConfirmDuplicateOverride] = useState(false);
  const [state, formAction, isPending] = useActionState<PatientMutationState, FormData>(registerWalkInPatientAction, { status: "idle" });

  const isExpanded = open || state.status === "duplicate_review" || state.status === "error";

  return (
    <section className="glass-panel-strong rounded-3xl p-5 sm:p-6">
      <ActionToastFeedback state={state} successTitle="Walk-In Patient Registered" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-blush text-berry">
            <UserPlus className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-ink sm:text-base">
              Register New Walk-In Patient (OKN-PHC Card Issuance)
            </h2>
            <p className="text-xs text-muted">
              Generates a unique <code className="font-mono text-berry">OKN-PHC-YYYY-NNNNNN</code> health number,
              opaque QR card, and runs automatic duplicate detection.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-semibold text-white shadow-soft transition-colors hover:bg-berry sm:text-sm"
        >
          {isExpanded ? (
            <>
              Hide Form <ChevronUp className="size-4" />
            </>
          ) : (
            <>
              <UserPlus className="size-4" /> New Walk-In Patient <ChevronDown className="size-4" />
            </>
          )}
        </button>
      </div>

      {isExpanded && (
        <form action={formAction} className="mt-6 space-y-6 border-t border-line pt-6">
          <input
            type="hidden"
            name="confirm_not_duplicate"
            value={confirmDuplicateOverride ? "true" : "false"}
          />

          {state.status === "error" && state.message && (
            <div role="alert" className="rounded-2xl border border-accent/40 bg-soft p-4 text-sm font-medium text-berry">
              {state.message}
            </div>
          )}

          {/* Human Verification Panel for Duplicate Detection (HOD Section 4.1) */}
          {state.status === "duplicate_review" && state.duplicateCandidates && (
            <div
              role="alert"
              className="space-y-4 rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-5 text-amber-950"
            >
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 size-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <h3 className="text-sm font-bold">Human Verification Required — Potential Existing Patient(s)</h3>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900">
                    {state.message} In compliance with clinical governance rules, records are never merged
                    automatically.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {state.duplicateCandidates.map((cand) => (
                  <div key={cand.id} className="rounded-xl border border-amber-200 bg-white p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-berry">{cand.patient_number}</span>
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">
                        {cand.confidence_score}% match
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-bold text-ink">{cand.full_name}</p>
                    <p className="mt-0.5 text-muted">
                      DOB: {cand.date_of_birth} · {cand.sex} · {cand.phone || "No phone"} · {cand.ward}
                    </p>
                    <p className="mt-1 text-[0.7rem] font-medium text-amber-800">
                      Matched on: {cand.match_reasons.join(", ")}
                    </p>
                    <Link
                      href={`/patients/${cand.id}`}
                      className="mt-2.5 inline-flex items-center gap-1 font-semibold text-berry hover:underline"
                    >
                      Open Existing Patient Record <ExternalLink className="size-3.5" />
                    </Link>
                  </div>
                ))}
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-amber-300 bg-white p-3 text-xs font-semibold text-ink">
                <input
                  type="checkbox"
                  checked={confirmDuplicateOverride}
                  onChange={(e) => setConfirmDuplicateOverride(e.target.checked)}
                  className="size-4 accent-berry"
                />
                <span>
                  I have verified with the patient/caregiver that this is a distinct individual — proceed to issue a new
                  OKN-PHC record.
                </span>
              </label>
            </div>
          )}

          {/* 1. Core Biodata */}
          <div>
            <h3 className="text-xs font-bold tracking-wider text-berry uppercase">1. Patient Biodata</h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-ink">First Name *</label>
                <input
                  name="first_name"
                  required
                  placeholder="e.g. Zainab"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Middle Name</label>
                <input
                  name="middle_name"
                  placeholder="Optional"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Surname / Last Name *</label>
                <input
                  name="last_name"
                  required
                  placeholder="e.g. Ohiani"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Date of Birth *</label>
                <input
                  type="date"
                  name="date_of_birth"
                  required
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Sex *</label>
                <select
                  name="sex"
                  required
                  defaultValue=""
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                >
                  <option value="" disabled>
                    Select sex
                  </option>
                  <option value="female">Female</option>
                  <option value="male">Male</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Preferred Language</label>
                <select
                  name="preferred_language"
                  defaultValue="en"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                >
                  <option value="en">English</option>
                  <option value="ebira">Ebira &amp; English</option>
                </select>
              </div>
            </div>
          </div>

          {/* 2. Contact, Okene Ward & Clinical Identifiers */}
          <div>
            <h3 className="text-xs font-bold tracking-wider text-berry uppercase">
              2. Contact, Okene Ward &amp; Identifiers
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-ink">Phone Number</label>
                <input
                  name="phone"
                  type="tel"
                  placeholder="0803 123 4567"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Ward in Okene LGA *</label>
                <input
                  name="ward"
                  list="okene-wards-list"
                  required
                  placeholder="Select or type Okene ward"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
                <datalist id="okene-wards-list">
                  {OKENE_WARDS.map((w) => (
                    <option key={w} value={w} />
                  ))}
                </datalist>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Community / Street Address</label>
                <input
                  name="address"
                  placeholder="House / Landmark in Okene"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Blood Group</label>
                <select
                  name="blood_group"
                  defaultValue=""
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                >
                  <option value="">Unknown / Pending</option>
                  {["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Genotype</label>
                <select
                  name="genotype"
                  defaultValue=""
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                >
                  <option value="">Unknown / Pending</option>
                  {["AA", "AS", "AC", "SS", "SC"].map((gt) => (
                    <option key={gt} value={gt}>
                      {gt}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">BHCPF / Insurance ID</label>
                <input
                  name="bhcpf_enrolment_id"
                  placeholder="Optional BHCPF number"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 3. Next of Kin / Caregiver */}
          <div>
            <h3 className="text-xs font-bold tracking-wider text-berry uppercase">
              3. Next of Kin or Child Caregiver
            </h3>
            <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-ink">Contact Role</label>
                <select
                  name="contact_type"
                  defaultValue="next_of_kin"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                >
                  <option value="next_of_kin">Next of Kin</option>
                  <option value="caregiver">Parent / Caregiver (for Child)</option>
                  <option value="emergency">Emergency Contact</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Full Name</label>
                <input
                  name="next_of_kin_name"
                  placeholder="Full name"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Relationship</label>
                <input
                  name="next_of_kin_relationship"
                  placeholder="e.g. Mother, Spouse"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink">Phone Number</label>
                <input
                  name="next_of_kin_phone"
                  type="tel"
                  placeholder="0803 123 4567"
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* 4. Optional Initial Clinical Baseline (Clinicians & Nurses Only) */}
          {canRecordClinical && (
            <div>
              <h3 className="text-xs font-bold tracking-wider text-berry uppercase">
                4. Initial Clinical Alerts &amp; Chronic Baseline (Optional)
              </h3>
              <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block text-xs font-semibold text-ink">Known Drug/Food Allergy</label>
                  <input
                    name="initial_allergy_allergen"
                    placeholder="e.g. Penicillin"
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Allergy Severity</label>
                  <select
                    name="initial_allergy_severity"
                    defaultValue="moderate"
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                  >
                    <option value="mild">Mild</option>
                    <option value="moderate">Moderate</option>
                    <option value="severe">Severe</option>
                    <option value="life_threatening">Life-Threatening</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Allergy Reaction</label>
                  <input
                    name="initial_allergy_reaction"
                    placeholder="e.g. Rash / swelling"
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-ink">Known Chronic Condition</label>
                  <input
                    name="initial_chronic_condition"
                    placeholder="e.g. Hypertension, Asthma"
                    className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3.5 text-sm text-ink focus:border-accent focus:bg-white focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Consents & Triage Flags */}
          <div className="flex flex-wrap gap-5 rounded-2xl border border-line bg-warm p-4 text-xs text-ink">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" name="sms_consent" defaultChecked className="size-4 accent-berry" />
              <span>Patient/Caregiver consents to SMS appointment &amp; immunisation reminders (NDPA 2023)</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" name="dob_estimated" className="size-4 accent-berry" />
              <span>Estimated birth date</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" name="is_vulnerable_priority" className="size-4 accent-berry" />
              <span>Flag for vulnerable priority queue handling</span>
            </label>
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="inline-flex h-11 cursor-pointer items-center rounded-full border border-line bg-white px-5 text-sm font-semibold text-muted hover:bg-soft hover:text-berry"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isPending}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-berry px-6 text-sm font-semibold text-white shadow-soft transition-colors hover:bg-berry-dark disabled:opacity-60"
            >
              <UserPlus className="size-4" aria-hidden="true" />
              {isPending ? "Registering & Checking Duplicates…" : "Register Patient & Issue OKN-PHC Card"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
