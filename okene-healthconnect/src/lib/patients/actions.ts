"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type { DuplicateCandidate } from "@/lib/patients/types";

export type PatientMutationState = {
  status: "idle" | "success" | "error" | "duplicate_review";
  message?: string;
  duplicateCandidates?: DuplicateCandidate[];
  createdPatientId?: string;
};

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

async function getTokenOrThrow(): Promise<string> {
  const store = await cookies();
  return store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
}

function firstApiError(payload: Record<string, unknown> | null, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload.detail === "string" && payload.detail) return payload.detail;
  for (const [k, v] of Object.entries(payload)) {
    if (Array.isArray(v) && typeof v[0] === "string") {
      return `${k.replace(/_/g, " ")}: ${v[0]}`;
    }
  }
  return fallback;
}

/** Staff-assisted walk-in patient registration with duplicate-detection human review. */
export async function registerWalkInPatientAction(
  _prev: PatientMutationState,
  formData: FormData,
): Promise<PatientMutationState> {
  const token = await getTokenOrThrow();
  if (!token) return { status: "error", message: "Your session has expired. Please sign in again." };

  const firstName = getStr(formData, "first_name");
  const lastName = getStr(formData, "last_name");
  const dob = getStr(formData, "date_of_birth");
  const sex = getStr(formData, "sex");
  const ward = getStr(formData, "ward");

  if (!firstName || !lastName || !dob || !sex || !ward) {
    return {
      status: "error",
      message: "First name, last name, date of birth, sex, and Okene ward are required.",
    };
  }

  const body = {
    first_name: firstName,
    middle_name: getStr(formData, "middle_name"),
    last_name: lastName,
    date_of_birth: dob,
    dob_estimated: formData.get("dob_estimated") === "on",
    sex,
    phone: getStr(formData, "phone"),
    email: getStr(formData, "email"),
    ward,
    community: getStr(formData, "community"),
    address: getStr(formData, "address"),
    blood_group: getStr(formData, "blood_group"),
    genotype: getStr(formData, "genotype"),
    preferred_language: getStr(formData, "preferred_language") || "en",
    bhcpf_enrolment_id: getStr(formData, "bhcpf_enrolment_id"),
    is_vulnerable_priority: formData.get("is_vulnerable_priority") === "on",
    next_of_kin_name: getStr(formData, "next_of_kin_name"),
    next_of_kin_relationship: getStr(formData, "next_of_kin_relationship"),
    next_of_kin_phone: getStr(formData, "next_of_kin_phone"),
    contact_type: getStr(formData, "contact_type") || "next_of_kin",
    initial_allergy_allergen: getStr(formData, "initial_allergy_allergen"),
    initial_allergy_severity: getStr(formData, "initial_allergy_severity") || "moderate",
    initial_allergy_reaction: getStr(formData, "initial_allergy_reaction"),
    initial_chronic_condition: getStr(formData, "initial_chronic_condition"),
    sms_consent: formData.get("sms_consent") === "on",
    confirm_not_duplicate: formData.get("confirm_not_duplicate") === "true",
  };

  let res: Response;
  try {
    res = await fetch(`${getBackendApiBaseUrl()}/patients/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }

  const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;

  if (res.status === 409 && payload?.code === "DUPLICATE_REVIEW_REQUIRED") {
    return {
      status: "duplicate_review",
      message: String(payload.detail ?? "Potential duplicate patient records detected."),
      duplicateCandidates: (payload.duplicate_candidates as DuplicateCandidate[]) ?? [],
    };
  }

  if (!res.ok || !payload?.id) {
    return {
      status: "error",
      message: firstApiError(payload, "Could not complete patient registration."),
    };
  }

  const createdId = String(payload.id);
  revalidatePath("/patients");
  redirect(`/patients/${createdId}`);
}

/** Opaque QR Token Lookup — scans/pastes UUID token and opens the patient's longitudinal EHR. */
export async function lookupPatientByQrAction(
  _prev: PatientMutationState,
  formData: FormData,
): Promise<PatientMutationState> {
  const token = await getTokenOrThrow();
  if (!token) return { status: "error", message: "Your session has expired. Please sign in again." };

  const rawInput = getStr(formData, "qr_token");
  const uuidMatch = rawInput.match(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
  const hexMatch = !uuidMatch ? rawInput.match(/\b([0-9a-f]{32})\b/i) : null;
  const rawQr = uuidMatch
    ? uuidMatch[0]
    : hexMatch
      ? `${hexMatch[1].slice(0, 8)}-${hexMatch[1].slice(8, 12)}-${hexMatch[1].slice(12, 16)}-${hexMatch[1].slice(16, 20)}-${hexMatch[1].slice(20)}`
      : "";
  if (!rawQr) {
    return {
      status: "error",
      message: "Scan a valid Okene HealthConnect QR card or paste its verification link.",
    };
  }

  let res: Response;
  try {
    res = await fetch(`${getBackendApiBaseUrl()}/patients/by-qr/${encodeURIComponent(rawQr)}/`, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      cache: "no-store",
    });
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }

  if (res.status === 404) {
    return { status: "error", message: "No active patient record matches that QR token." };
  }
  const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
  if (!res.ok || !payload?.id) {
    return { status: "error", message: firstApiError(payload, "Unable to retrieve record from QR card.") };
  }

  redirect(`/patients/${String(payload.id)}`);
}

/** Update patient demographics with tamper-evident audit logging. */
export async function updatePatientDemographicsAction(
  patientId: string,
  _prev: PatientMutationState,
  formData: FormData,
): Promise<PatientMutationState> {
  const token = await getTokenOrThrow();
  if (!token) return { status: "error", message: "Session expired." };

  const body = {
    phone: getStr(formData, "phone"),
    ward: getStr(formData, "ward"),
    community: getStr(formData, "community"),
    address: getStr(formData, "address"),
    blood_group: getStr(formData, "blood_group"),
    genotype: getStr(formData, "genotype"),
    preferred_language: getStr(formData, "preferred_language") || "en",
    bhcpf_enrolment_id: getStr(formData, "bhcpf_enrolment_id"),
    is_vulnerable_priority: formData.get("is_vulnerable_priority") === "on",
  };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/${encodeURIComponent(patientId)}/`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not update patient details.") };
    }
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }

  revalidatePath(`/patients/${patientId}`);
  revalidatePath("/patients");
  return { status: "success", message: "Patient record updated and logged in the tamper-evident audit ledger." };
}

/** Record clinical allergy (restricted on backend to Nurses/Midwives & Clinicians). */
export async function addPatientAllergyAction(
  patientId: string,
  _prev: PatientMutationState,
  formData: FormData,
): Promise<PatientMutationState> {
  const token = await getTokenOrThrow();
  if (!token) return { status: "error", message: "Session expired." };

  const allergen = getStr(formData, "allergen");
  const reaction = getStr(formData, "reaction");
  if (!allergen || !reaction) {
    return { status: "error", message: "Allergen name and clinical reaction description are required." };
  }

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/${encodeURIComponent(patientId)}/allergies/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({
        allergen,
        category: getStr(formData, "category") || "drug",
        severity: getStr(formData, "severity") || "moderate",
        reaction,
      }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not save allergy.") };
    }
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }

  revalidatePath(`/patients/${patientId}`);
  return { status: "success", message: "Allergy recorded and highlighted on the patient banner." };
}

/** Record chronic or past medical history entry (restricted on backend to Nurses/Midwives & Clinicians). */
export async function addPatientMedicalHistoryAction(
  patientId: string,
  _prev: PatientMutationState,
  formData: FormData,
): Promise<PatientMutationState> {
  const token = await getTokenOrThrow();
  if (!token) return { status: "error", message: "Session expired." };

  const conditionName = getStr(formData, "condition_name");
  if (!conditionName) {
    return { status: "error", message: "Condition or medical history title is required." };
  }

  const diagDate = getStr(formData, "diagnosis_date");
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/${encodeURIComponent(patientId)}/medical-history/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({
        condition_name: conditionName,
        category: getStr(formData, "category") || "chronic",
        status: getStr(formData, "status") || "active",
        sensitivity_level: getStr(formData, "sensitivity_level") || "standard",
        diagnosis_date: diagDate || null,
        notes: getStr(formData, "notes"),
      }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not record medical history.") };
    }
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }

  revalidatePath(`/patients/${patientId}`);
  return { status: "success", message: "Medical history added to longitudinal EHR." };
}

/** Add Next-of-Kin, Emergency Contact, or Caregiver. */
export async function addPatientContactAction(
  patientId: string,
  _prev: PatientMutationState,
  formData: FormData,
): Promise<PatientMutationState> {
  const token = await getTokenOrThrow();
  if (!token) return { status: "error", message: "Session expired." };

  const fullName = getStr(formData, "full_name");
  const relationship = getStr(formData, "relationship");
  const phone = getStr(formData, "phone");
  if (!fullName || !relationship || !phone) {
    return { status: "error", message: "Contact full name, relationship, and phone number are required." };
  }

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/${encodeURIComponent(patientId)}/contacts/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({
        contact_type: getStr(formData, "contact_type") || "next_of_kin",
        full_name: fullName,
        relationship,
        phone,
        address: getStr(formData, "address"),
        receives_sms_reminders: formData.get("receives_sms_reminders") === "on",
      }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not save patient contact.") };
    }
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }

  revalidatePath(`/patients/${patientId}`);
  return { status: "success", message: "Contact saved." };
}
