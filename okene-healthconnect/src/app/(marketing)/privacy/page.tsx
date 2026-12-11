import type { Metadata } from "next";
import { Eyebrow } from "@/components/shared/section-heading";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Protection",
  description:
    "How Okene HealthConnect protects patient confidentiality under the Nigeria Data Protection Act 2023 and National Health Act 2014.",
};

export default function PrivacyPage() {
  return (
    <section className="bg-warm py-14 sm:py-20">
      <div className="mx-auto max-w-3xl px-5 sm:px-8">
        <Eyebrow>Data Protection & Confidentiality</Eyebrow>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mt-3 text-sm text-muted">
          Aligned with the Nigeria Data Protection Act (NDPA) 2023, Nigeria Data Protection Commission (NDPC) guidance,
          and the National Health Act 2014.
        </p>

        <div className="mt-8 space-y-6 rounded-3xl border border-line bg-white p-6 text-sm leading-relaxed text-ink/90 shadow-soft sm:p-9 sm:text-base">
          <div>
            <h2 className="text-lg font-bold text-ink">1. Purpose Limitation & Data Minimisation</h2>
            <p className="mt-2 text-muted">
              Okene HealthConnect collects only demographic, contact, and clinical health information strictly necessary
              for primary healthcare delivery, continuity of maternal and child care, immunisation scheduling, essential
              medicine dispensing, and electronic referrals across participating Primary Healthcare Centres in Okene LGA.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-ink">2. Role-Based & Facility-Scoped Access Control</h2>
            <p className="mt-2 text-muted">
              Access to electronic health records is strictly enforced by server-side Role-Based Access Control (RBAC)
              and facility assignment. For example, pharmacists only access prescriptions and dispensing records;
              community health workers only access household outreach and assigned follow-up tasks; and sensitive
              clinical records (including HIV-related and confidential reproductive services) require explicit elevated
              clinical permissions.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-ink">3. Opaque QR Digital Patient Cards</h2>
            <p className="mt-2 text-muted">
              Digital and printed Okene HealthConnect QR patient cards embed only an opaque random UUID identifier —
              never medical diagnoses, allergies, or personal telephone numbers. Scanning a card requires an
              authenticated healthcare worker session.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-ink">4. Cryptographic Security & Tamper-Evident Audit Trails</h2>
            <p className="mt-2 text-muted">
              Passwords are protected with Argon2id hashing, sessions automatically terminate after clinical workstation
              inactivity, offline records are encrypted prior to synchronisation, and every record view, modification, or
              prescription event is logged in an append-only SHA-256 hash-chained audit ledger.
            </p>
          </div>

          <div>
            <h2 className="text-lg font-bold text-ink">5. Informed Consent & Patient Rights</h2>
            <p className="mt-2 text-muted">
              Patients and caregivers grant explicit consent for electronic record storage, SMS/voice reminders, and
              inter-facility referral sharing, and may review or update communication preferences at their registered
              Primary Healthcare Centre.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
