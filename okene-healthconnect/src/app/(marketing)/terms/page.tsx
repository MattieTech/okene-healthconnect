import type { Metadata } from "next";
import { Eyebrow } from "@/components/shared/section-heading";

export const metadata: Metadata = {
  title: "Terms of Service & Clinical Governance",
  description: "Terms of use, clinical safety boundaries, and staff governance for Okene HealthConnect.",
};

export default function TermsPage() {
  return (
    <section className="bg-warm py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <Eyebrow>Platform Governance</Eyebrow>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Terms of Service
        </h1>

        <div className="mt-8 space-y-6 rounded-3xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/90 shadow-soft sm:p-9 sm:text-base">
          <div>
            <h2 className="text-lg font-bold text-ink">1. Clinical Decision Support Disclaimer</h2>
            <p className="mt-2 text-muted">
              Okene HealthConnect assists healthcare delivery through unified electronic records, threshold-based
              preventive follow-up flags, and appointment reminders. The software never performs autonomous medical
              diagnoses and never replaces the clinical judgement of qualified doctors, nurses, midwives, pharmacists, or
              laboratory professionals.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-ink">2. Emergency Medical Care</h2>
            <p className="mt-2 text-muted">
              Online appointment booking and remote follow-up messaging are designed for routine and preventive primary
              care. In a medical or obstetric emergency, proceed immediately to the nearest Primary Healthcare Centre or
              Reference Hospital, Okene.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-ink">3. Authorised Staff Conduct</h2>
            <p className="mt-2 text-muted">
              Healthcare staff accounts are provisioned exclusively by authorised administrators. Sharing credentials,
              accessing patient records without a legitimate care purpose, or exporting identifiable health records
              without authorisation is prohibited and continuously audited.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
