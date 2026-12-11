"use client";

import Link from "next/link";
import { useActionState, useState, type FormEvent } from "react";
import { routes } from "@/config/site";
import { updatePasswordAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_STATE, type AuthActionState } from "@/lib/auth/state";
import { validatePasswordStrength } from "@/lib/auth/validation";
import {
  AuthAlert,
  AuthSubmitButton,
  FormField,
  PasswordInput,
  SupabaseSetupHint,
} from "@/components/auth/form-controls";

export function ResetPasswordForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    updatePasswordAction,
    INITIAL_AUTH_STATE,
  );
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const errors = {
    ...state.fieldErrors,
    ...clientErrors,
  };

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: Record<string, string> = {};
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
          Need a new recovery link?{" "}
          <Link
            href={routes.forgotPassword}
            className="rounded font-semibold text-berry underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Request another link
          </Link>
        </p>
      </form>
    </div>
  );
}
