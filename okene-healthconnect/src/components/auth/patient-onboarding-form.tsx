"use client";

import { useActionState, useState } from "react";
import { MapPin, Phone, UserCheck } from "lucide-react";
import { completePatientOnboardingAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_STATE, type AuthActionState } from "@/lib/auth/state";
import {
  AuthAlert,
  AuthSubmitButton,
  FormField,
  IconInput,
} from "@/components/auth/form-controls";

export function PatientOnboardingForm({ firstName }: { firstName: string }) {
  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    completePatientOnboardingAction,
    INITIAL_AUTH_STATE,
  );
  const [preferredWard, setPreferredWard] = useState("");
  const [emergencyName, setEmergencyName] = useState("");
  const [emergencyPhone, setEmergencyPhone] = useState("");

  const errors = state.fieldErrors ?? {};

  return (
    <div className="space-y-5">
      {state.status === "error" && state.message && (
        <AuthAlert tone="error" message={state.message} />
      )}

      <div className="rounded-xl border border-line bg-white px-4 py-3 text-xs leading-relaxed text-muted">
        Welcome{firstName ? `, ${firstName}` : ""}! These optional details help us match you with nearby Primary
        Healthcare Centres and keep an emergency contact on file.
      </div>

      <form action={formAction} noValidate className="space-y-4">
        <FormField
          id="onboard-ward"
          label="Community or Area in Okene"
          optionalLabel="optional"
          hint="Helps highlight Primary Healthcare Centres closest to you."
          error={errors.preferredWard}
        >
          <IconInput
            id="onboard-ward"
            name="preferredWard"
            type="text"
            placeholder="e.g., Bariki, Lafia, Obehira, Otutu…"
            icon={MapPin}
            value={preferredWard}
            onChange={(e) => setPreferredWard(e.target.value)}
            hasError={Boolean(errors.preferredWard)}
          />
        </FormField>

        <FormField
          id="onboard-emergency-name"
          label="Emergency Contact Name"
          optionalLabel="optional"
          error={errors.emergencyContactName}
        >
          <IconInput
            id="onboard-emergency-name"
            name="emergencyContactName"
            type="text"
            placeholder="Full name of a trusted family member"
            icon={UserCheck}
            value={emergencyName}
            onChange={(e) => setEmergencyName(e.target.value)}
            hasError={Boolean(errors.emergencyContactName)}
          />
        </FormField>

        <FormField
          id="onboard-emergency-phone"
          label="Emergency Contact Phone"
          optionalLabel="optional"
          error={errors.emergencyContactPhone}
        >
          <IconInput
            id="onboard-emergency-phone"
            name="emergencyContactPhone"
            type="tel"
            inputMode="tel"
            placeholder="0803 123 4567"
            icon={Phone}
            value={emergencyPhone}
            onChange={(e) => setEmergencyPhone(e.target.value)}
            hasError={Boolean(errors.emergencyContactPhone)}
          />
        </FormField>

        <div className="space-y-3 pt-2">
          <AuthSubmitButton
            label="Save Profile & Continue"
            pendingLabel="Saving your profile…"
            pending={isPending}
          />

          <button
            type="submit"
            name="intent"
            value="skip"
            disabled={isPending}
            className="inline-flex h-11 w-full cursor-pointer items-center justify-center rounded-xl border border-line bg-white px-4 text-sm font-semibold text-muted transition-colors hover:border-accent/40 hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60"
          >
            Skip for now
          </button>
        </div>
      </form>
    </div>
  );
}
