"use client";

import Link from "next/link";
import { useActionState, useState, type FormEvent } from "react";
import { Calendar, CheckCircle2, Mail, Phone, User } from "lucide-react";
import { routes } from "@/config/site";
import { registerPatientAction } from "@/lib/auth/actions";
import { INITIAL_AUTH_STATE, type AuthActionState } from "@/lib/auth/state";
import { GENDER_OPTIONS, validatePatientRegistration } from "@/lib/auth/validation";
import {
  AuthAlert,
  AuthSubmitButton,
  FormField,
  IconInput,
  PasswordInput,
  SupabaseSetupHint,
} from "@/components/auth/form-controls";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PatientRegisterForm({ supabaseConfigured }: { supabaseConfigured: boolean }) {
  const [state, formAction, isPending] = useActionState<AuthActionState, FormData>(
    registerPatientAction,
    INITIAL_AUTH_STATE,
  );

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [gender, setGender] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [clientErrors, setClientErrors] = useState<Record<string, string>>({});

  const errors = {
    ...state.fieldErrors,
    ...clientErrors,
  };

  function clearError(field: string) {
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const copy = { ...prev };
        delete copy[field];
        return copy;
      });
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const validationErrors = validatePatientRegistration({
      firstName,
      lastName,
      email,
      phone,
      dateOfBirth,
      gender,
      password,
      confirmPassword,
      consent,
    });

    if (Object.keys(validationErrors).length > 0) {
      event.preventDefault();
      setClientErrors(validationErrors);
      return;
    }

    setClientErrors({});
  }

  if (state.status === "verification_required") {
    return (
      <div className="rounded-2xl border border-line bg-white p-6 text-center shadow-soft sm:p-8">
        <span className="mx-auto inline-flex size-12 items-center justify-center rounded-full bg-blush text-berry">
          <CheckCircle2 className="size-6" aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-bold text-ink">Verify your account to finish onboarding</h2>
        <p className="mt-2.5 text-sm leading-relaxed text-muted">{state.message}</p>
        <p className="mt-4 rounded-xl bg-warm px-4 py-3 text-xs leading-relaxed text-muted">
          Once verified, you&rsquo;ll be guided to complete your patient profile preferences before entering your
          dashboard.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <ButtonLink href={routes.login} variant="accent" size="md">
            Continue to Sign In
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

      {state.status === "error" && state.message && !Object.keys(errors).length && (
        <div className="mb-5">
          <AuthAlert tone="error" message={state.message} />
        </div>
      )}

      <form action={formAction} onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="reg-first-name" label="First Name" error={errors.firstName}>
            <IconInput
              id="reg-first-name"
              name="firstName"
              type="text"
              autoComplete="given-name"
              placeholder="Amina"
              icon={User}
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                clearError("firstName");
              }}
              hasError={Boolean(errors.firstName)}
              aria-describedby={errors.firstName ? "reg-first-name-error" : undefined}
              required
            />
          </FormField>

          <FormField id="reg-last-name" label="Last Name" error={errors.lastName}>
            <IconInput
              id="reg-last-name"
              name="lastName"
              type="text"
              autoComplete="family-name"
              placeholder="Bello"
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                clearError("lastName");
              }}
              hasError={Boolean(errors.lastName)}
              aria-describedby={errors.lastName ? "reg-last-name-error" : undefined}
              required
            />
          </FormField>
        </div>

        <FormField
          id="reg-phone"
          label="Phone Number"
          hint="Used for appointment reminders and phone sign-in."
          error={errors.phone}
        >
          <IconInput
            id="reg-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="0803 123 4567 or +234 803 123 4567"
            icon={Phone}
            value={phone}
            onChange={(e) => {
              setPhone(e.target.value);
              clearError("phone");
            }}
            hasError={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "reg-phone-error" : "reg-phone-hint"}
            required
          />
        </FormField>

        <FormField
          id="reg-email"
          label="Email Address"
          optionalLabel="optional"
          hint="Recommended so you can receive email password reset links."
          error={errors.email}
        >
          <IconInput
            id="reg-email"
            name="email"
            type="email"
            inputMode="email"
            autoComplete="email"
            placeholder="amina@example.com"
            icon={Mail}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              clearError("email");
            }}
            hasError={Boolean(errors.email)}
            aria-describedby={errors.email ? "reg-email-error" : "reg-email-hint"}
          />
        </FormField>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField id="reg-dob" label="Date of Birth" error={errors.dateOfBirth}>
            <IconInput
              id="reg-dob"
              name="dateOfBirth"
              type="date"
              autoComplete="bday"
              icon={Calendar}
              value={dateOfBirth}
              onChange={(e) => {
                setDateOfBirth(e.target.value);
                clearError("dateOfBirth");
              }}
              hasError={Boolean(errors.dateOfBirth)}
              aria-describedby={errors.dateOfBirth ? "reg-dob-error" : undefined}
              required
            />
          </FormField>

          <FormField id="reg-gender" label="Gender" error={errors.gender}>
            <select
              id="reg-gender"
              name="gender"
              value={gender}
              onChange={(e) => {
                setGender(e.target.value);
                clearError("gender");
              }}
              aria-invalid={Boolean(errors.gender) || undefined}
              aria-describedby={errors.gender ? "reg-gender-error" : undefined}
              required
              className={cn(
                "h-12 w-full rounded-xl border bg-white px-3.5 text-base transition-colors focus:outline-none focus:ring-3 sm:text-sm",
                gender ? "text-ink" : "text-muted/80",
                errors.gender
                  ? "border-accent focus:border-accent focus:ring-accent/20"
                  : "border-line hover:border-accent/40 focus:border-accent focus:ring-accent/15",
              )}
            >
              <option value="" disabled>
                Select gender
              </option>
              {GENDER_OPTIONS.map((option) => (
                <option key={option.value} value={option.value} className="text-ink">
                  {option.label}
                </option>
              ))}
            </select>
          </FormField>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <FormField
            id="reg-password"
            label="Password"
            hint="8+ characters with a letter & number."
            error={errors.password}
          >
            <PasswordInput
              id="reg-password"
              name="password"
              autoComplete="new-password"
              placeholder="Create password"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                clearError("password");
              }}
              hasError={Boolean(errors.password)}
              aria-describedby={errors.password ? "reg-password-error" : "reg-password-hint"}
              required
            />
          </FormField>

          <FormField id="reg-confirm-password" label="Confirm Password" error={errors.confirmPassword}>
            <PasswordInput
              id="reg-confirm-password"
              name="confirmPassword"
              autoComplete="new-password"
              placeholder="Repeat password"
              value={confirmPassword}
              onChange={(e) => {
                setConfirmPassword(e.target.value);
                clearError("confirmPassword");
              }}
              hasError={Boolean(errors.confirmPassword)}
              aria-describedby={errors.confirmPassword ? "reg-confirm-password-error" : undefined}
              required
            />
          </FormField>
        </div>

        <div className="pt-1">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-white p-3.5 text-sm leading-relaxed text-ink select-none">
            <input
              type="checkbox"
              name="consent"
              checked={consent}
              onChange={(e) => {
                setConsent(e.target.checked);
                clearError("consent");
              }}
              aria-invalid={Boolean(errors.consent) || undefined}
              aria-describedby={errors.consent ? "reg-consent-error" : undefined}
              className="mt-1 size-4 shrink-0 rounded border-line accent-accent focus:ring-2 focus:ring-accent"
              required
            />
            <span className="text-xs leading-relaxed text-muted sm:text-[0.8125rem]">
              I agree to the Okene HealthConnect{" "}
              <Link
                href={routes.privacy}
                className="font-semibold text-berry underline-offset-4 hover:text-accent hover:underline"
              >
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link
                href={routes.terms}
                className="font-semibold text-berry underline-offset-4 hover:text-accent hover:underline"
              >
                Terms of Service
              </Link>
              , and consent to secure handling of my account details.
            </span>
          </label>
          {errors.consent && (
            <p id="reg-consent-error" role="alert" className="mt-1.5 text-xs font-medium text-berry">
              {errors.consent}
            </p>
          )}
        </div>

        <div className="pt-1">
          <AuthSubmitButton
            label="Create Patient Account"
            pendingLabel="Creating your account…"
            pending={isPending}
          />
        </div>

        <p className="pt-1 text-center text-sm text-muted">
          Already have an account?{" "}
          <Link
            href={routes.login}
            className="rounded font-semibold text-berry underline-offset-4 transition-colors hover:text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Sign in
          </Link>
        </p>
      </form>
    </div>
  );
}
