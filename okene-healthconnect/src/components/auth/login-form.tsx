"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, type FormEvent } from "react";
import { User } from "lucide-react";
import { routes } from "@/config/site";
import { loginPatientAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_STATE, type AuthActionState } from "@/lib/auth/state";
import { parseEmailOrPhone } from "@/lib/auth/validation";
import {
  AuthAlert,
  AuthSubmitButton,
  FormField,
  IconInput,
  PasswordInput,
  SupabaseSetupHint,
} from "@/components/auth/form-controls";

export function LoginForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "";
  const callbackError = searchParams.get("error");

  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    loginPatientAction,
    INITIAL_AUTH_STATE,
  );
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const errors = {
    ...state.fieldErrors,
    ...clientErrors,
  };

  function clearFieldError(field: string) {
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const nextErrors: Record<string, string> = {};
    const parsed = parseEmailOrPhone(identifier);
    if (parsed.kind === "invalid") {
      nextErrors.identifier = parsed.message;
    }
    if (!password) {
      nextErrors.password = "Enter your password.";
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

      {callbackError === "callback" && state.status === "idle" && (
        <div className="mb-5">
          <AuthAlert
            tone="error"
            message="That verification link has expired or was already used. Sign in below or request a new link."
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
        <input type="hidden" name="next" value={nextPath} />

        <FormField id="login-identifier" label="Email or Phone Number" error={errors.identifier}>
          <IconInput
            id="login-identifier"
            name="identifier"
            type="text"
            inputMode="email"
            autoComplete="username"
            placeholder="e.g., amina@example.com or 0803 123 4567"
            icon={User}
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              clearFieldError("identifier");
            }}
            hasError={Boolean(errors.identifier)}
            aria-describedby={errors.identifier ? "login-identifier-error" : undefined}
            required
          />
        </FormField>

        <FormField id="login-password" label="Password" error={errors.password}>
          <PasswordInput
            id="login-password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearFieldError("password");
            }}
            hasError={Boolean(errors.password)}
            aria-describedby={errors.password ? "login-password-error" : undefined}
            required
          />
        </FormField>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink select-none">
            <input
              type="checkbox"
              name="rememberMe"
              defaultChecked
              className="size-4 rounded border-line accent-accent focus:ring-2 focus:ring-accent"
            />
            <span>Keep me signed in</span>
          </label>

          <Link
            href={routes.forgotPassword}
            className="rounded text-sm font-semibold text-accent underline-offset-4 transition-colors hover:text-berry hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Forgot password?
          </Link>
        </div>

        <AuthSubmitButton label="Sign in to Account" pendingLabel="Signing you in…" pending={isPending} />

        <p className="pt-1 text-center text-sm text-muted">
          New to HealthConnect?{" "}
          <Link
            href={routes.patientRegister}
            className="rounded font-semibold text-berry underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Create an account
          </Link>
        </p>
      </form>
    </div>
  );
}
