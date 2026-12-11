export const GENDER_OPTIONS = [
  { value: "female", label: "Female" },
  { value: "male", label: "Male" },
  { value: "prefer_not_to_say", label: "Prefer not to say" },
] as const;

export type GenderValue = (typeof GENDER_OPTIONS)[number]["value"];

export type ParsedIdentifier =
  | { kind: "email"; value: string }
  | { kind: "phone"; value: string }
  | { kind: "invalid"; message: string };

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/**
 * Normalises Nigerian local numbers (`0803...`, `070...`, `090...`, `081...`, `091...`)
 * and international numbers (`+234...`) to E.164 (`+2348031234567`).
 */
export function normalizePhoneNumber(raw: string): string | null {
  const compact = raw.trim().replace(/[\s\-().]/g, "");
  if (!compact) return null;

  if (/^0[789][01]\d{8}$/.test(compact)) {
    return `+234${compact.slice(1)}`;
  }
  if (/^234[789][01]\d{8}$/.test(compact)) {
    return `+${compact}`;
  }
  if (/^\+2340[789][01]\d{8}$/.test(compact)) {
    return `+234${compact.slice(5)}`;
  }
  if (/^\+[1-9]\d{7,14}$/.test(compact)) {
    return compact;
  }

  return null;
}

export function isValidEmail(raw: string): boolean {
  const trimmed = raw.trim().toLowerCase();
  return trimmed.length <= 254 && EMAIL_REGEX.test(trimmed);
}

/** Determines whether an identifier field holds a valid email address or phone number. */
export function parseEmailOrPhone(raw: string): ParsedIdentifier {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { kind: "invalid", message: "Enter your email address or phone number." };
  }

  if (trimmed.includes("@")) {
    if (!isValidEmail(trimmed)) {
      return { kind: "invalid", message: "Enter a valid email address (for example, amina@example.com)." };
    }
    return { kind: "email", value: trimmed.toLowerCase() };
  }

  const looksNumeric = /^[+\d\s\-().]+$/.test(trimmed);
  if (looksNumeric) {
    const phone = normalizePhoneNumber(trimmed);
    if (!phone) {
      return {
        kind: "invalid",
        message: "Enter a valid Nigerian phone number (for example, 0803 123 4567 or +234 803 123 4567).",
      };
    }
    return { kind: "phone", value: phone };
  }

  return {
    kind: "invalid",
    message: "Enter a valid email address or phone number.",
  };
}

export function validatePasswordStrength(password: string): string | null {
  if (!password) {
    return "Create a password.";
  }
  if (password.length < 8) {
    return "Password must be at least 8 characters long.";
  }
  if (password.length > 128) {
    return "Password must be 128 characters or fewer.";
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return "Include at least one letter and one number in your password.";
  }
  return null;
}

export function validatePersonName(raw: string, label: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return `Enter your ${label.toLowerCase()}.`;
  }
  if (trimmed.length < 2) {
    return `${label} must be at least 2 characters.`;
  }
  if (trimmed.length > 60) {
    return `${label} must be 60 characters or fewer.`;
  }
  if (!/^[\p{L}\p{M}'\-.\s]+$/u.test(trimmed)) {
    return `${label} contains unsupported characters.`;
  }
  return null;
}

export function validateDateOfBirth(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) {
    return "Select your date of birth.";
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return "Enter a valid date of birth.";
  }

  const [yearStr, monthStr, dayStr] = trimmed.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    Number.isNaN(date.getTime()) ||
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return "Enter a valid calendar date.";
  }

  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  if (date.getTime() > todayUtc) {
    return "Date of birth cannot be in the future.";
  }
  if (year < 1900) {
    return "Enter a valid year of birth.";
  }

  return null;
}

export function isValidGender(value: string): value is GenderValue {
  return GENDER_OPTIONS.some((item) => item.value === value);
}

export type PatientRegistrationInput = {
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  password: string;
  confirmPassword: string;
  consent: boolean;
};

export function validatePatientRegistration(input: PatientRegistrationInput): Record<string, string> {
  const errors: Record<string, string> = {};

  const firstErr = validatePersonName(input.firstName, "First name");
  if (firstErr) errors.firstName = firstErr;

  const lastErr = validatePersonName(input.lastName, "Last name");
  if (lastErr) errors.lastName = lastErr;

  const normalizedPhone = normalizePhoneNumber(input.phone);
  if (!input.phone.trim()) {
    errors.phone = "Enter your phone number.";
  } else if (!normalizedPhone) {
    errors.phone = "Enter a valid phone number (e.g., 0803 123 4567 or +234 803 123 4567).";
  }

  if (input.email.trim() && !isValidEmail(input.email)) {
    errors.email = "Enter a valid email address or leave this field blank.";
  }

  const dobErr = validateDateOfBirth(input.dateOfBirth);
  if (dobErr) errors.dateOfBirth = dobErr;

  if (!isValidGender(input.gender)) {
    errors.gender = "Select a gender option.";
  }

  const passwordErr = validatePasswordStrength(input.password);
  if (passwordErr) errors.password = passwordErr;

  if (!input.confirmPassword) {
    errors.confirmPassword = "Confirm your password.";
  } else if (input.password !== input.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  if (!input.consent) {
    errors.consent = "You must agree to the Privacy Policy and Terms of Service to create an account.";
  }

  return errors;
}

/**
 * Maps raw authentication provider errors into safe, non-enumerating user feedback.
 * Never reveals whether a specific account exists or leaks internal database/config details.
 */
export function toSafeAuthMessage(
  rawMessage: string | undefined,
  context: "login" | "register" | "recovery" | "reset",
): string {
  const msg = (rawMessage ?? "").toLowerCase();

  if (msg.includes("rate limit") || msg.includes("too many requests")) {
    return "Too many attempts right now. Please wait a few minutes before trying again.";
  }

  if (msg.includes("phone") && (msg.includes("provider") || msg.includes("sms") || msg.includes("disabled"))) {
    return "Phone authentication is not yet enabled on the server. Add an email address or enable an SMS provider in Supabase Auth.";
  }

  if (context === "login") {
    if (msg.includes("email not confirmed") || msg.includes("phone not confirmed")) {
      return "Please verify your account using the confirmation link or code sent to you before signing in.";
    }
    return "Unable to sign in with those credentials. Check your email or phone number and password, then try again.";
  }

  if (context === "register") {
    if (msg.includes("already registered") || msg.includes("already exists")) {
      return "We could not complete registration with those details. If you already have an account, try signing in or resetting your password.";
    }
    return "We could not create your account right now. Please review your details and try again.";
  }

  if (context === "reset") {
    if (msg.includes("same password") || msg.includes("different from the old")) {
      return "Choose a new password that is different from your previous password.";
    }
    if (msg.includes("session") || msg.includes("expired") || msg.includes("token")) {
      return "Your recovery session has expired. Request a fresh password recovery link to continue.";
    }
    return "Unable to update your password right now. Request a new recovery link and try again.";
  }

  return "Unable to process your request right now. Please try again shortly.";
}
