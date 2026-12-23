"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Mail } from "lucide-react";
import { routes } from "@/config/site";
import { requestPasswordRecoveryAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_STATE, type AuthActionState } from "@/lib/auth/state";
import { parseEmailOrPhone } from "@/lib/auth/validation";
import {
  AuthAlert,
  AuthSubmitButton,
  FormField,
  IconInput,
  SupabaseSetupHint,
} from "@/components/auth/form-controls";
import { ButtonLink } from "@/components/ui/button";

export function ForgotPasswordForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const searchParams = useSearchParams();
  const expiredLink = searchParams.get("error") === "expired";

  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    requestPasswordRecoveryAction,
    INITIAL_AUTH_STATE,
  );
  const [identifier, setIdentifier] = useState("");
  const [clientError, setClientError] = useState<string | undefined>();

  const fieldError = clientError ?? state.fieldErrors?.identifier;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const parsed = parseEmailOrPhone(identifier);
    if (parsed.kind === "invalid") {
      event.preventDefault();
      setClientError(parsed.message);
      return;
    }
    setClientError(undefined);
  }

  if (state.status === "success" && state.message) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-center shadow-soft sm:p-7">
        <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-blush text-berry">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-lg font-bold text-ink">Check your messages</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{state.message}</p>
        <p className="mt-4 rounded-xl bg-warm px-4 py-3 text-xs leading-relaxed text-muted">
          For security, recovery links expire after a short period. If nothing arrives within a few minutes, check your
          spam folder or confirm the email/phone linked to your profile.
        </p>
        <div className="mt-6 flex flex-col gap-2.5">
          <ButtonLink
            href={`${routes.resetPassword}?identifier=${encodeURIComponent(identifier.trim())}`}
            variant="primary"
            size="md"
            className="w-full rounded-xl"
          >
            Enter 6-Digit Reset Code
          </ButtonLink>
          <ButtonLink href={routes.login} variant="secondary" size="md" className="w-full rounded-xl">
            Return to Sign In
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SupabaseSetupHint configured={supabaseConfigured} />

      {expiredLink && state.status === "idle" && (
        <div className="mb-5">
          <AuthAlert
            tone="error"
            message="Your password recovery link expired or was already used. Request a fresh link below."
          />
        </div>
      )}

      {state.status === "unconfigured" && state.message && (
        <div className="mb-5">
          <AuthAlert tone="unconfigured" title="Supabase configuration needed" message={state.message} />
        </div>
      )}

      {state.status === "error" && state.message && (
        <div className="mb-5">
          <AuthAlert tone="error" message={state.message} />
        </div>
      )}

      <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-5">
        <FormField
          id="recovery-identifier"
          label="Email or Phone Number"
          hint="Enter the email address or phone number you used when creating your account."
          error={fieldError}
        >
          <IconInput
            id="recovery-identifier"
            name="identifier"
            type="text"
            inputMode="email"
            autoComplete="username"
            placeholder="e.g., amina@example.com or 0803 123 4567"
            icon={Mail}
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (clientError) setClientError(undefined);
            }}
            hasError={Boolean(fieldError)}
            aria-describedby={fieldError ? "recovery-identifier-error" : "recovery-identifier-hint"}
            required
          />
        </FormField>

        <AuthSubmitButton
          label="Send Recovery Instructions"
          pendingLabel="Sending recovery instructions…"
          pending={isPending}
        />

        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-white p-3.5 text-xs leading-relaxed text-muted">
          <KeyRound className="mt-0.5 size-4 shrink-0 text-berry" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-ink">How recovery works:</strong> Email accounts receive a secure
            one-time reset link; phone-only accounts receive an SMS verification code. Healthcare staff who lose access
            to their work contact can also ask their Facility Administrator for identity verification.
          </p>
        </div>

        <p className="text-center text-sm text-muted">
          Remembered your password?{" "}
          <Link
            href={routes.login}
            className="rounded font-semibold text-berry underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Back to sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
