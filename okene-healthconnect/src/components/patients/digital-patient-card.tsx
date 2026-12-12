"use client";

import { useState } from "react";
import { Check, Copy, Maximize2, Printer, ShieldCheck, X } from "lucide-react";
import { LogoMark } from "@/components/brand/logo";
import type { PatientEhrRecord } from "@/lib/patients/types";

export function DigitalPatientCard({ record }: { record: PatientEhrRecord }) {
  const [copied, setCopied] = useState(false);
  const [enlarged, setEnlarged] = useState(false);
  const primaryContact = record.contacts[0];

  function copyVerifyLink() {
    const url = `${window.location.origin}/verify-card/${record.qr_token}`;
    void navigator.clipboard?.writeText(url);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="rounded-3xl border border-berry/25 bg-white p-6 shadow-soft print:border-2 print:border-berry print:shadow-none sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-3">
          <LogoMark className="size-10" />
          <div>
            <p className="text-xs font-bold tracking-wider text-berry uppercase">
              Okene LGA Primary Healthcare Network
            </p>
            <h3 className="text-base font-extrabold text-ink">
              Digital Patient Identification Card
            </h3>
          </div>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            type="button"
            onClick={copyVerifyLink}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-3.5 text-xs font-semibold text-ink transition-colors hover:border-accent/40 hover:bg-soft hover:text-berry"
          >
            {copied ? <Check className="size-3.5 text-emerald-600" /> : <Copy className="size-3.5" />}
            {copied ? "Link Copied" : "Copy Verify Link"}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-semibold text-white transition-colors hover:bg-berry-dark"
          >
            <Printer className="size-3.5" aria-hidden="true" />
            Print Card
          </button>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
        <div className="space-y-3 sm:col-span-8">
          <div>
            <p className="text-xs font-semibold text-muted uppercase">Patient Full Name</p>
            <p className="text-xl font-extrabold text-ink">{record.full_name}</p>
            <p className="mt-0.5 font-mono text-sm font-bold text-berry">{record.patient_number}</p>
          </div>

          <dl className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl bg-warm p-2.5">
              <dt className="text-muted">Date of Birth / Sex</dt>
              <dd className="mt-0.5 font-semibold text-ink capitalize">
                {record.date_of_birth} · {record.sex}
              </dd>
            </div>
            <div className="rounded-xl bg-warm p-2.5">
              <dt className="text-muted">Primary PHC</dt>
              <dd className="mt-0.5 font-semibold text-ink">{record.primary_facility.name}</dd>
            </div>
            <div className="rounded-xl bg-warm p-2.5">
              <dt className="text-muted">Ward / Community</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {record.ward || record.primary_facility.ward}
              </dd>
            </div>
            <div className="rounded-xl bg-warm p-2.5">
              <dt className="text-muted">Blood / Genotype</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {record.blood_group || "—"} / {record.genotype || "—"}
              </dd>
            </div>
            <div className="rounded-xl bg-warm p-2.5 sm:col-span-2">
              <dt className="text-muted">Emergency / Caregiver Contact</dt>
              <dd className="mt-0.5 font-semibold text-ink">
                {primaryContact
                  ? `${primaryContact.full_name} (${primaryContact.phone})`
                  : record.phone || "On file at PHC"}
              </dd>
            </div>
          </dl>

          <p className="flex items-center gap-1.5 text-[0.72rem] text-muted">
            <ShieldCheck className="size-3.5 shrink-0 text-berry" aria-hidden="true" />
            Privacy-safe QR card: contains only a secure verification link (no personal or medical details stored).
          </p>
        </div>

        <div className="flex flex-col items-center justify-center rounded-2xl border border-berry/20 bg-soft p-5 sm:col-span-4">
          <button
            type="button"
            onClick={() => setEnlarged(true)}
            title="Tap to enlarge QR code for scanning"
            className="group relative cursor-pointer rounded-2xl border border-line bg-white p-2 shadow-soft transition-transform hover:scale-[1.02]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={record.qr_svg_data_uri}
              alt={`Scannable Okene HealthConnect QR code for ${record.patient_number}`}
              className="size-52 rounded-xl sm:size-56"
            />
            <span className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-berry print:hidden">
              <Maximize2 className="size-3" /> Tap to enlarge
            </span>
          </button>
          <p className="mt-2.5 text-center text-xs font-bold text-berry">
            Scan to verify at PHC
          </p>
          <p className="mt-0.5 text-center font-mono text-[11px] font-semibold text-muted">
            {record.patient_number}
          </p>
        </div>
      </div>

      {enlarged && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Enlarged Patient QR Code"
          onClick={() => setEnlarged(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/80 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative flex w-full max-w-sm flex-col items-center rounded-3xl bg-white p-6 text-center shadow-lift"
          >
            <button
              type="button"
              onClick={() => setEnlarged(false)}
              aria-label="Close enlarged QR code"
              className="absolute top-3 right-3 inline-flex size-9 cursor-pointer items-center justify-center rounded-full bg-soft text-muted hover:text-berry"
            >
              <X className="size-5" />
            </button>
            <p className="text-xs font-bold tracking-wide text-berry uppercase">Okene HealthConnect</p>
            <p className="mt-0.5 text-base font-extrabold text-ink">{record.full_name}</p>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={record.qr_svg_data_uri}
              alt={`Large scannable QR code for ${record.patient_number}`}
              className="mt-4 size-72 rounded-2xl border border-line bg-white p-2"
            />
            <p className="mt-3 font-mono text-sm font-bold text-berry">{record.patient_number}</p>
            <p className="mt-1 text-xs text-muted">Hold your phone steady for the PHC scanner.</p>
          </div>
        </div>
      )}
    </div>
  );
}
