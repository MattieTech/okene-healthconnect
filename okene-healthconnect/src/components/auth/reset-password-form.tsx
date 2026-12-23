"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, type FormEvent } from "react";
import { CheckCircle2, KeyRound, Mail } from "lucide-react";
import { routes } from "@/config/site";
import { updatePasswordAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_STATE, type AuthActionState } from "@/lib/auth/state";
import { parseEmailOrPhone, validatePasswordStrength } from "@/lib/auth/validation";
import {
  AuthAlert,
  AuthSubmitButton,
  FormField,
  IconInput,
  PasswordInput,
  SupabaseSetupHint,
} from "@/components/auth/form-controls";
import { ButtonLink } from "@/components/ui/button";

export function ResetPasswordForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const searchParams = useSearchParams();
  const initialIdentifier = searchParams.get("identifier") ?? "";

  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    updatePasswordAction,
    INITIAL_AUTH_STATE,
  );
  const [identifier, setIdentifier] = useState(initialIdentifier);
  const [otpCode, setOtpCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const errors = {
    ...state.fieldErrors,
    ...clientErrors,
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: Record<string, string> = {};
    const parsed = parseEmailOrPhone(identifier);
    if (parsed.kind === "invalid") nextErrors.identifier = parsed.message;
    if (!/^\d{6}$/.test(otpCode.trim())) {
      nextErrors.otpCode = "Enter the 6-digit verification code sent to you.";
    }
    const passwordErr = validatePasswordStrength(password);
    if (passwordErr) nextErrors.password = passwordErr;
    if (!confirmPassword) {
      nextErrors.confirmPassword = "Confirm your new password.";
    } else if (password !== confirmPassword) {
      nextErrors.confirmPassword = "Passwords do not match.";
    }

    if (Object.keys(nextErrors).length > 0) {
      event.preventDefault();
      setClientErrors(nextErrors);
      return;
    }

    setClientErrors({});
  }

  if (state.status === "success" && state.message) {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-center shadow-soft sm:p-7">
        <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-blush text-berry">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-lg font-bold text-ink">Password Updated</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{state.message}</p>
        <div className="mt-6">
          <ButtonLink href={routes.login} variant="primary" size="md" className="w-full rounded-xl">
            Sign In Now
          </ButtonLink>
        </div>
      </div>
    );
  }

  return (
    <div>
      <SupabaseSetupHint configured={supabaseConfigured} />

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
          id="reset-identifier"
          label="Email or Phone Number"
          error={errors.identifier}
        >
          <IconInput
            id="reset-identifier"
            name="identifier"
            type="text"
            inputMode="email"
            autoComplete="username"
            placeholder="e.g., amina@example.com or 0803 123 4567"
            icon={Mail}
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              if (clientErrors.identifier) {
                setClientErrors((prev) => ({ ...prev, identifier: "" }));
              }
            }}
            hasError={Boolean(errors.identifier)}
            aria-describedby={errors.identifier ? "reset-identifier-error" : undefined}
            required
          />
        </FormField>

        <FormField
          id="reset-otp"
          label="6-Digit Verification Code"
          hint="Check your email or SMS for the 6-digit reset code."
          error={errors.otpCode}
        >
          <IconInput
            id="reset-otp"
            name="otpCode"
            type="text"
            inputMode="numeric"
            maxLength={6}
            autoComplete="one-time-code"
            placeholder="123456"
            icon={KeyRound}
            value={otpCode}
            onChange={(e) => {
              setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6));
              if (clientErrors.otpCode) {
                setClientErrors((prev) => ({ ...prev, otpCode: "" }));
              }
            }}
            hasError={Boolean(errors.otpCode)}
            aria-describedby={errors.otpCode ? "reset-otp-error" : "reset-otp-hint"}
            required
          />
        </FormField>

        <FormField
          id="new-password"
          label="New Password"
          hint="Use at least 8 characters with at least one letter and one number."
          error={errors.password}
        >
          <PasswordInput
            id="new-password"
            name="password"
            autoComplete="new-password"
            placeholder="Create new password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (clientErrors.password) {
                setClientErrors((prev) => ({ ...prev, password: "" }));
              }
            }}
            hasError={Boolean(errors.password)}
            aria-describedby={errors.password ? "new-password-error" : "new-password-hint"}
            required
          />
        </FormField>

        <FormField id="confirm-new-password" label="Confirm New Password" error={errors.confirmPassword}>
          <PasswordInput
            id="confirm-new-password"
            name="confirmPassword"
            autoComplete="new-password"
            placeholder="Repeat new password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (clientErrors.confirmPassword) {
                setClientErrors((prev) => ({ ...prev, confirmPassword: "" }));
              }
            }}
            hasError={Boolean(errors.confirmPassword)}
            aria-describedby={errors.confirmPassword ? "confirm-new-password-error" : undefined}
            required
          />
        </FormField>

        <AuthSubmitButton label="Save New Password" pendingLabel="Updating password…" pending={isPending} />

        <p className="text-center text-sm text-muted">
          Need a new verification code?{" "}
          <Link
            href={routes.forgotPassword}
            className="rounded font-semibold text-berry underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Request another code
          </Link>
        </p>
      </form>
    </div>
  );
}
