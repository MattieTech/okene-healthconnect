"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useActionState, useState, type FormEvent } from "react";
import { ShieldCheck, UserCheck } from "lucide-react";
import { routes } from "@/config/site";
import { loginStaffAction } from "@/lib/auth/actions";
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

const STAFF_GROUPS = [
  "Clinicians",
  "Nurses & Midwives",
  "Pharmacists",
  "Laboratory Staff",
  "Records Officers",
  "Community Health Workers",
  "PHC & LGA Admins",
] as const;

export function StaffLoginForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next") ?? "";

  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    loginStaffAction,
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

      <ul aria-label="Authorized staff roles" className="mb-5 flex flex-wrap justify-center gap-1.5">
        {STAFF_GROUPS.map((group) => (
          <li
            key={group}
            className="rounded-full border border-line bg-white px-2.5 py-1 text-[0.75rem] font-medium text-muted"
          >
            {group}
          </li>
        ))}
      </ul>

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

        <FormField
          id="staff-identifier"
          label="Staff Email or Registered Phone"
          error={errors.identifier}
        >
          <IconInput
            id="staff-identifier"
            name="identifier"
            type="text"
            inputMode="email"
            autoComplete="username"
            placeholder="e.g., dr.ibrahim@phc.gov.ng or +234…"
            icon={UserCheck}
            value={identifier}
            onChange={(e) => {
              setIdentifier(e.target.value);
              clearFieldError("identifier");
            }}
            hasError={Boolean(errors.identifier)}
            aria-describedby={errors.identifier ? "staff-identifier-error" : undefined}
            required
          />
        </FormField>

        <FormField id="staff-password" label="Password" error={errors.password}>
          <PasswordInput
            id="staff-password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your staff password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              clearFieldError("password");
            }}
            hasError={Boolean(errors.password)}
            aria-describedby={errors.password ? "staff-password-error" : undefined}
            required
          />
        </FormField>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
          <label className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-ink select-none">
            <input
              type="checkbox"
              name="rememberMe"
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

        <AuthSubmitButton
          label="Sign in to Staff Workspace"
          pendingLabel="Verifying staff credentials…"
          pending={isPending}
        />

        <div className="flex items-start gap-2.5 rounded-xl border border-line bg-white p-3.5 text-xs leading-relaxed text-muted">
          <ShieldCheck className="mt-0.5 size-4 shrink-0 text-berry" aria-hidden="true" />
          <p>
            <strong className="font-semibold text-ink">Administrator-approved accounts only:</strong> Staff and
            administrator accounts cannot be self-registered. Contact your Primary Healthcare Centre administrator for
            account provisioning or role changes.
          </p>
        </div>
      </form>
    </div>
  );
}
