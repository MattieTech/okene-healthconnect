"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { routes } from "@/config/site";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";
import { isStaffRole, isUserRole, resolvePostLoginDestination, type UserRole } from "@/lib/auth/roles";
import type { AuthActionState } from "@/lib/auth/state";
import {
  isValidEmail,
  normalizePhoneNumber,
  parseEmailOrPhone,
  validatePasswordStrength,
  validatePatientRegistration,
  validatePersonName,
} from "@/lib/auth/validation";

const BACKEND_OFFLINE_MESSAGE =
  "Unable to connect to the healthcare service right now. Please check your internet connection and try again.";

function getString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

async function storeSessionCookies(
  tokens: { access: string; refresh: string },
  persistentSession: boolean,
): Promise<void> {
  const cookieStore = await cookies();
  const secure = process.env.NODE_ENV === "production";
  const baseOptions = {
    httpOnly: true,
    secure,
    sameSite: "lax" as const,
    path: "/",
  };

  cookieStore.set(ACCESS_TOKEN_COOKIE, tokens.access, {
    ...baseOptions,
    ...(persistentSession ? { maxAge: 60 * 60 * 2 } : {}),
  });
  cookieStore.set(REFRESH_TOKEN_COOKIE, tokens.refresh, {
    ...baseOptions,
    ...(persistentSession ? { maxAge: 60 * 60 * 24 * 7 } : {}),
  });
}

async function clearSessionCookies(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_TOKEN_COOKIE);
  cookieStore.delete(REFRESH_TOKEN_COOKIE);
}

type AuthApiPayload = {
  tokens?: { access: string; refresh: string };
  user?: {
    role?: string;
    onboarding_completed?: boolean;
    is_active?: boolean;
  };
  detail?: string;
  [key: string]: unknown;
};

function extractApiErrorMessage(payload: AuthApiPayload | null, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload.detail === "string" && payload.detail.trim()) {
    return payload.detail;
  }
  for (const val of Object.values(payload)) {
    if (Array.isArray(val) && typeof val[0] === "string") {
      return val[0];
    }
    if (typeof val === "string" && val.trim()) {
      return val;
    }
  }
  return fallback;
}

/** Patient & general login (`/login`). */
export async function loginPatientAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const identifier = getString(formData, "identifier");
  const password = getString(formData, "password");
  const rememberMe = formData.get("rememberMe") === "on";
  const next = getString(formData, "next");

  const values = { identifier };
  const fieldErrors: Record<string, string> = {};

  const parsed = parseEmailOrPhone(identifier);
  if (parsed.kind === "invalid") {
    fieldErrors.identifier = parsed.message;
  }
  if (!password) {
    fieldErrors.password = "Enter your password.";
  }

  if (Object.keys(fieldErrors).length > 0 || parsed.kind === "invalid") {
    return { status: "error", fieldErrors, values };
  }

  let response: Response;
  try {
    response = await fetch(`${getBackendApiBaseUrl()}/auth/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ identifier: parsed.value, password }),
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: BACKEND_OFFLINE_MESSAGE, values };
  }

  const payload = (await response.json().catch(() => null)) as AuthApiPayload | null;
  if (!response.ok || !payload?.tokens || !payload?.user) {
    return {
      status: "error",
      message: extractApiErrorMessage(
        payload,
        "Unable to sign in with those credentials. Check your email or phone number and password.",
      ),
      values,
    };
  }

  const role: UserRole = isUserRole(payload.user.role) ? payload.user.role : "patient";
  await storeSessionCookies(payload.tokens, rememberMe);

  const destination = resolvePostLoginDestination(role, next, !payload.user.onboarding_completed);
  redirect(destination);
}

/** Healthcare staff login (`/staff/login`). Rejects non-staff roles server-side across all 9 staff roles. */
export async function loginStaffAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const identifier = getString(formData, "identifier");
  const password = getString(formData, "password");
  const rememberMe = formData.get("rememberMe") === "on";
  const next = getString(formData, "next");

  const values = { identifier };
  const fieldErrors: Record<string, string> = {};

  const parsed = parseEmailOrPhone(identifier);
  if (parsed.kind === "invalid") {
    fieldErrors.identifier = parsed.message;
  }
  if (!password) {
    fieldErrors.password = "Enter your password.";
  }

  if (Object.keys(fieldErrors).length > 0 || parsed.kind === "invalid") {
    return { status: "error", fieldErrors, values };
  }

  let response: Response;
  try {
    response = await fetch(`${getBackendApiBaseUrl()}/auth/staff/login/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ identifier: parsed.value, password }),
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: BACKEND_OFFLINE_MESSAGE, values };
  }

  const payload = (await response.json().catch(() => null)) as AuthApiPayload | null;
  if (!response.ok || !payload?.tokens || !payload?.user || !isUserRole(payload.user.role)) {
    return {
      status: "error",
      message: extractApiErrorMessage(
        payload,
        "Unable to verify staff credentials. Check your email or phone number and password.",
      ),
      values,
    };
  }

  if (!isStaffRole(payload.user.role)) {
    return {
      status: "error",
      message:
        "This portal is restricted to authorized clinical and administrative staff. If you are a patient, please use the Patient Login page.",
      values,
    };
  }

  await storeSessionCookies(payload.tokens, rememberMe);
  const destination = resolvePostLoginDestination(payload.user.role, next, false);
  redirect(destination);
}

/** Patient self-registration (`/register/patient`). Strictly creates a `patient` role + OKN-PHC record. */
export async function registerPatientAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const firstName = getString(formData, "firstName");
  const lastName = getString(formData, "lastName");
  const email = getString(formData, "email");
  const phone = getString(formData, "phone");
  const dateOfBirth = getString(formData, "dateOfBirth");
  const gender = getString(formData, "gender");
  const password = getString(formData, "password");
  const confirmPassword = getString(formData, "confirmPassword");
  const consent = formData.get("consent") === "on";

  const values = { firstName, lastName, email, phone, dateOfBirth, gender };

  const fieldErrors = validatePatientRegistration({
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

  if (Object.keys(fieldErrors).length > 0) {
    return {
      status: "error",
      message: "Please review the highlighted fields below.",
      fieldErrors,
      values,
    };
  }

  const normalizedPhone = normalizePhoneNumber(phone)!;
  const cleanEmail = email.trim().toLowerCase();

  let response: Response;
  try {
    response = await fetch(`${getBackendApiBaseUrl()}/auth/register/patient/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        phone: normalizedPhone,
        email: cleanEmail && isValidEmail(cleanEmail) ? cleanEmail : "",
        date_of_birth: dateOfBirth.trim(),
        gender,
        password,
        consent,
      }),
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: BACKEND_OFFLINE_MESSAGE, values };
  }

  const payload = (await response.json().catch(() => null)) as AuthApiPayload | null;
  if (!response.ok || !payload?.tokens) {
    return {
      status: "error",
      message: extractApiErrorMessage(
        payload,
        "We could not create your patient account right now. Please review your details and try again.",
      ),
      values,
    };
  }

  await storeSessionCookies(payload.tokens, true);
  redirect(routes.patientOnboarding);
}

/** Password recovery (`/forgot-password`). Non-enumerating feedback. */
export async function requestPasswordRecoveryAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const identifier = getString(formData, "identifier");
  const values = { identifier };

  const parsed = parseEmailOrPhone(identifier);
  if (parsed.kind === "invalid") {
    return {
      status: "error",
      fieldErrors: { identifier: parsed.message },
      values,
    };
  }

  try {
    await fetch(`${getBackendApiBaseUrl()}/auth/password-recovery/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ identifier: parsed.value }),
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: BACKEND_OFFLINE_MESSAGE, values };
  }

  return {
    status: "success",
    message:
      parsed.kind === "email"
        ? "If an account matches that email address, we have dispatched secure password reset instructions."
        : "If an account matches that phone number, a recovery verification notice has been dispatched via SMS.",
    values,
  };
}

/** Verify 6-digit OTP and reset password (`/reset-password`). */
export async function updatePasswordAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const identifier = getString(formData, "identifier");
  const otpCode = getString(formData, "otpCode");
  const password = getString(formData, "password");
  const confirmPassword = getString(formData, "confirmPassword");
  const values = { identifier };

  const fieldErrors: Record<string, string> = {};
  const parsed = parseEmailOrPhone(identifier);
  if (parsed.kind === "invalid") {
    fieldErrors.identifier = parsed.message;
  }

  if (!/^\d{6}$/.test(otpCode)) {
    fieldErrors.otpCode = "Enter the 6-digit verification code sent to you.";
  }

  const passwordErr = validatePasswordStrength(password);
  if (passwordErr) fieldErrors.password = passwordErr;

  if (!confirmPassword) {
    fieldErrors.confirmPassword = "Confirm your new password.";
  } else if (password !== confirmPassword) {
    fieldErrors.confirmPassword = "Passwords do not match.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors, values };
  }

  let response: Response;
  try {
    response = await fetch(`${getBackendApiBaseUrl()}/auth/password-recovery/verify/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        identifier: parsed.kind === "invalid" ? identifier : parsed.value,
        otp_code: otpCode,
        new_password: password,
      }),
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: BACKEND_OFFLINE_MESSAGE, values };
  }

  const payload = (await response.json().catch(() => null)) as AuthApiPayload | null;
  if (!response.ok) {
    return {
      status: "error",
      message: extractApiErrorMessage(
        payload,
        "Invalid or expired verification code. Please check your code or request a new one.",
      ),
      values,
    };
  }

  return {
    status: "success",
    message: "Your password has been reset successfully. You can now sign in with your new password.",
  };
}

/** Patient post-registration onboarding (`/patient/onboarding`). */
export async function completePatientOnboardingAction(
  _prevState: AuthActionState,
  formData: FormData,
): Promise<AuthActionState> {
  const intent = getString(formData, "intent");
  const preferredWard = getString(formData, "preferredWard").trim();
  const emergencyContactName = getString(formData, "emergencyContactName").trim();
  const emergencyContactPhone = getString(formData, "emergencyContactPhone").trim();

  const values = { preferredWard, emergencyContactName, emergencyContactPhone };
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? "";

  if (!accessToken) {
    redirect(routes.login);
  }

  if (intent === "skip") {
    try {
      await fetch(`${getBackendApiBaseUrl()}/auth/onboarding/`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ skip: true }),
        cache: "no-store",
      });
    } catch {
      // Proceed gracefully to dashboard
    }
    redirect(routes.patientDashboard);
  }

  const fieldErrors: Record<string, string> = {};
  if (preferredWard.length > 80) {
    fieldErrors.preferredWard = "Community or ward name must be 80 characters or fewer.";
  }
  if (emergencyContactName) {
    const nameErr = validatePersonName(emergencyContactName, "Emergency contact name");
    if (nameErr) fieldErrors.emergencyContactName = nameErr;
  }
  let normalizedEmergencyPhone = "";
  if (emergencyContactPhone) {
    const norm = normalizePhoneNumber(emergencyContactPhone);
    if (!norm) {
      fieldErrors.emergencyContactPhone = "Enter a valid phone number (e.g., 0803 123 4567).";
    } else {
      normalizedEmergencyPhone = norm;
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", fieldErrors, values };
  }

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/onboarding/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
      body: JSON.stringify({
        skip: false,
        preferred_ward: preferredWard,
        emergency_contact_name: emergencyContactName,
        emergency_contact_phone: normalizedEmergencyPhone,
      }),
      cache: "no-store",
    });

    if (!res.ok) {
      return {
        status: "error",
        message: "We could not save your profile preferences right now. Please try again.",
        values,
      };
    }
  } catch {
    return { status: "error", message: BACKEND_OFFLINE_MESSAGE, values };
  }

  redirect(routes.patientDashboard);
}

/** Terminates the current session, records audit logout, and clears HttpOnly cookies. */
export async function signOutAction(): Promise<void> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (accessToken) {
    try {
      await fetch(`${getBackendApiBaseUrl()}/auth/logout/`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        cache: "no-store",
      });
    } catch {
      // Proceed with local cookie cleanup even if backend is unreachable
    }
  }
  await clearSessionCookies();
  redirect(routes.login);
}
