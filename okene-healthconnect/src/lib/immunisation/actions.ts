"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type ImmunisationActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_IMMUNISATION_STATE: ImmunisationActionState = { status: "idle" };

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function getOptNum(formData: FormData, key: string): number | null {
  const s = getStr(formData, key);
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function firstApiError(payload: Record<string, unknown> | null, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload.detail === "string" && payload.detail) return payload.detail;
  for (const val of Object.values(payload)) {
    if (Array.isArray(val) && typeof val[0] === "string") return val[0];
    if (typeof val === "string" && val.trim()) return val;
  }
  return fallback;
}

async function postImmunisation(path: string, body?: Record<string, unknown>) {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { ok: false, payload: { detail: "Session expired." }, offline: false };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, payload, offline: false };
  } catch {
    return { ok: false, payload: null, offline: true };
  }
}

function revalidateChildHealth() {
  revalidatePath("/child-health");
  revalidatePath("/nurse/dashboard");
  revalidatePath("/chw/dashboard");
  revalidatePath("/patients");
}

export async function registerChildAction(
  _prev: ImmunisationActionState,
  formData: FormData,
): Promise<ImmunisationActionState> {
  void _prev;
  const firstName = getStr(formData, "first_name");
  const lastName = getStr(formData, "last_name");
  const dob = getStr(formData, "date_of_birth");
  const sex = getStr(formData, "sex");
  const ward = getStr(formData, "ward");
  const caregiverName = getStr(formData, "caregiver_name");
  const caregiverPhone = getStr(formData, "caregiver_phone");

  if (!firstName || !lastName || !dob || !sex || !ward || !caregiverName || !caregiverPhone) {
    return { status: "error", message: "All child and caregiver fields are required." };
  }

  const { ok, payload, offline } = await postImmunisation("/immunisation/children/", {
    first_name: firstName,
    last_name: lastName,
    date_of_birth: dob,
    sex,
    ward,
    caregiver_name: caregiverName,
    caregiver_relationship: getStr(formData, "caregiver_relationship") || "Mother",
    caregiver_phone: caregiverPhone,
    sms_consent: formData.get("sms_consent") === "on",
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not register child.") };

  revalidateChildHealth();
  return {
    status: "success",
    message: `Child registered (${String(payload?.patient_number ?? "")}) with ${String(payload?.vaccines_scheduled ?? 0)} NPI vaccine milestones generated.`,
  };
}

export async function administerVaccineAction(
  _prev: ImmunisationActionState,
  formData: FormData,
): Promise<ImmunisationActionState> {
  void _prev;
  const recordId = getStr(formData, "record_id");
  const batch = getStr(formData, "batch_number_text");
  if (!recordId || !batch) {
    return { status: "error", message: "Vaccine batch number is required." };
  }

  const { ok, payload, offline } = await postImmunisation(
    `/immunisation/records/${encodeURIComponent(recordId)}/administer/`,
    {
      batch_number_text: batch,
      aefi_observed: formData.get("aefi_observed") === "on",
      notes: getStr(formData, "notes"),
    },
  );

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not record vaccine dose.") };

  revalidateChildHealth();
  return { status: "success", message: "Vaccine dose recorded and matching defaulter task resolved." };
}

export async function recordGrowthAction(
  _prev: ImmunisationActionState,
  formData: FormData,
): Promise<ImmunisationActionState> {
  void _prev;
  const patientId = getStr(formData, "patient_id");
  const weight = getOptNum(formData, "weight_kg");
  if (!patientId || weight === null) {
    return { status: "error", message: "Select a child and enter current weight (kg)." };
  }

  const { ok, payload, offline } = await postImmunisation("/immunisation/growth/", {
    patient_id: patientId,
    weight_kg: weight,
    height_cm: getOptNum(formData, "height_cm"),
    muac_cm: getOptNum(formData, "muac_cm"),
    feeding_practice: getStr(formData, "feeding_practice"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not save growth measurement.") };

  revalidateChildHealth();
  return {
    status: "success",
    message: `Growth measurement saved (Nutrition status: ${String(payload?.nutrition_classification ?? "normal").replace(/_/g, " ")}).`,
  };
}

export async function runDefaulterSweepAction(
  _prev: ImmunisationActionState,
): Promise<ImmunisationActionState> {
  void _prev;
  const { ok, payload, offline } = await postImmunisation("/immunisation/defaulters/");
  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not run defaulter tracking sweep.") };

  revalidateChildHealth();
  return {
    status: "success",
    message: `Defaulter tracking sweep complete: ${payload?.marked_overdue ?? 0} newly overdue, ${payload?.follow_up_tasks_created ?? 0} CHW follow-up tasks, ${payload?.caregiver_reminders_queued ?? 0} SMS reminders queued.`,
  };
}

export async function resolveDefaulterTaskAction(
  _prev: ImmunisationActionState,
  formData: FormData,
): Promise<ImmunisationActionState> {
  void _prev;
  const taskId = getStr(formData, "task_id");
  const statusVal = getStr(formData, "status");
  const outcomeNotes = getStr(formData, "outcome_notes");
  if (!taskId || !statusVal || outcomeNotes.length < 3) {
    return { status: "error", message: "Enter follow-up status and outcome notes." };
  }

  const { ok, payload, offline } = await postImmunisation(
    `/immunisation/defaulters/${encodeURIComponent(taskId)}/resolve/`,
    { status: statusVal, outcome_notes: outcomeNotes },
  );

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not update follow-up task.") };

  revalidateChildHealth();
  return { status: "success", message: "Defaulter follow-up outcome saved." };
}
