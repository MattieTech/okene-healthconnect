"use client";

import { useActionState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { QrCode, Search } from "lucide-react";
import {
  lookupPatientByQrAction,
  type PatientMutationState,
} from "@/lib/patients/actions";

export function QrLookupBar() {
  const [state, formAction, isPending] = useActionState<PatientMutationState, FormData>(lookupPatientByQrAction, { status: "idle" });

  return (
    <div className="glass-panel-strong rounded-3xl p-5 sm:p-6">
      <ActionToastFeedback state={state} successTitle="Patient Found" />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-2xl bg-blush text-berry">
            <QrCode className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-sm font-bold text-ink sm:text-base">
              Instant QR Digital Patient Card Lookup
            </h2>
            <p className="text-xs leading-relaxed text-muted">
              Scan with a clinic 2D QR reader or paste an opaque card UUID token to open the patient&rsquo;s EHR.
            </p>
          </div>
        </div>

        <form action={formAction} className="flex w-full max-w-xl flex-col gap-2 sm:flex-row">
          <input
            type="text"
            name="qr_token"
            placeholder="Scan QR card or paste verification link..."
            required
            className="h-11 flex-1 rounded-xl border border-line bg-warm px-3.5 font-mono text-xs text-ink placeholder:font-sans placeholder:text-muted focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/20"
          />
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl bg-berry px-5 text-sm font-semibold text-white transition-colors hover:bg-berry-dark disabled:opacity-60"
          >
            <Search className="size-4" aria-hidden="true" />
            {isPending ? "Verifying QR…" : "Retrieve by QR"}
          </button>
        </form>
      </div>

      {state.status === "error" && state.message && (
        <p role="alert" className="mt-3 rounded-xl bg-soft px-3.5 py-2 text-xs font-semibold text-berry">
          {state.message}
        </p>
      )}
    </div>
  );
}
