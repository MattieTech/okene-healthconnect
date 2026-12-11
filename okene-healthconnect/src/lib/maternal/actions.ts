"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type MaternalActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_MATERNAL_ACTION_STATE: MaternalActionState = { status: "idle" };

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

async function postMaternal(path: string, body: Record<string, unknown>) {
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
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, payload, offline: false };
  } catch {
    return { ok: false, payload: null, offline: true };
  }
}

function revalidateMaternal() {
  revalidatePath("/maternal");
  revalidatePath("/nurse/dashboard");
  revalidatePath("/doctor/dashboard");
}

export async function registerPregnancyAction(
  _prev: MaternalActionState,
  formData: FormData,
): Promise<MaternalActionState> {
  void _prev;
  const patientId = getStr(formData, "patient_id");
  const lmpDate = getStr(formData, "lmp_date");
  if (!patientId || !lmpDate) {
    return { status: "error", message: "Select a female patient and Last Menstrual Period (LMP) date." };
  }

  const { ok, payload, offline } = await postMaternal("/maternal/episodes/", {
    patient_id: patientId,
    gravida: getOptNum(formData, "gravida") || 1,
    para: getOptNum(formData, "para") ?? 0,
    lmp_date: lmpDate,
    edd_calculation_method: getStr(formData, "edd_calculation_method") || "lmp_naegele",
    previous_caesarean: formData.get("previous_caesarean") === "on",
    planned_delivery_facility_id: getStr(formData, "planned_delivery_facility_id") || null,
    delivery_plan_notes: getStr(formData, "delivery_plan_notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not register pregnancy.") };

  revalidateMaternal();
  return {
    status: "success",
    message: `Antenatal episode registered (Estimated Delivery Date: ${String(payload?.edd_date ?? "")}).`,
  };
}

export async function recordAncVisitAction(
  _prev: MaternalActionState,
  formData: FormData,
): Promise<MaternalActionState> {
  void _prev;
  const episodeId = getStr(formData, "episode_id");
  const sys = getOptNum(formData, "systolic_bp");
  const dia = getOptNum(formData, "diastolic_bp");
  const weight = getOptNum(formData, "weight_kg");
  if (!episodeId || sys === null || dia === null || weight === null) {
    return { status: "error", message: "Blood pressure and maternal weight are required." };
  }

  const { ok, payload, offline } = await postMaternal(`/maternal/episodes/${encodeURIComponent(episodeId)}/visits/`, {
    systolic_bp: sys,
    diastolic_bp: dia,
    weight_kg: weight,
    fundal_height_cm: getOptNum(formData, "fundal_height_cm"),
    fetal_heart_rate: getOptNum(formData, "fetal_heart_rate"),
    fetal_presentation: getStr(formData, "fetal_presentation"),
    oedema_present: formData.get("oedema_present") === "on",
    urine_protein: getStr(formData, "urine_protein") || "negative",
    haemoglobin_g_dl: getOptNum(formData, "haemoglobin_g_dl"),
    iptp_sp_given: formData.get("iptp_sp_given") === "on",
    tt_vaccine_given: formData.get("tt_vaccine_given") === "on",
    iron_folate_dispensed: formData.get("iron_folate_dispensed") === "on",
    next_appointment_date: getStr(formData, "next_appointment_date") || null,
    clinical_notes: getStr(formData, "clinical_notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not record ANC visit.") };

  const flags = Array.isArray(payload?.risk_flags) ? (payload.risk_flags as string[]) : [];
  revalidateMaternal();
  return {
    status: "success",
    message:
      flags.length > 0
        ? `ANC observation saved — Clinical Review Alert raised: ${flags.join("; ")}.`
        : `ANC Contact #${String(payload?.contact_number ?? "")} recorded cleanly.`,
  };
}

export async function recordDeliveryAction(
  _prev: MaternalActionState,
  formData: FormData,
): Promise<MaternalActionState> {
  void _prev;
  const episodeId = getStr(formData, "episode_id");
  const deliveryDate = getStr(formData, "delivery_date");
  const deliveryMode = getStr(formData, "delivery_mode");
  const deliveryOutcome = getStr(formData, "delivery_outcome");
  if (!episodeId || !deliveryDate || !deliveryMode || !deliveryOutcome) {
    return { status: "error", message: "Delivery date, mode, and outcome are required." };
  }

  const { ok, payload, offline } = await postMaternal(`/maternal/episodes/${encodeURIComponent(episodeId)}/delivery/`, {
    delivery_date: deliveryDate,
    delivery_mode: deliveryMode,
    delivery_outcome: deliveryOutcome,
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not record delivery.") };

  revalidateMaternal();
  return { status: "success", message: "Delivery information recorded." };
}

export async function recordPostnatalVisitAction(
  _prev: MaternalActionState,
  formData: FormData,
): Promise<MaternalActionState> {
  void _prev;
  const motherId = getStr(formData, "mother_patient_id");
  const timing = getStr(formData, "visit_timing");
  if (!motherId || !timing) {
    return { status: "error", message: "Select mother and postnatal visit timing." };
  }

  const { ok, payload, offline } = await postMaternal("/maternal/postnatal/", {
    anc_episode_id: getStr(formData, "anc_episode_id") || null,
    mother_patient_id: motherId,
    visit_timing: timing,
    maternal_bp: getStr(formData, "maternal_bp"),
    breastfeeding_counselled: formData.get("breastfeeding_counselled") === "on",
    newborn_weight_kg: getOptNum(formData, "newborn_weight_kg"),
    notes: getStr(formData, "notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not save postnatal visit.") };

  revalidateMaternal();
  return { status: "success", message: "Postnatal follow-up visit saved." };
}

export async function recordFamilyPlanningAction(
  _prev: MaternalActionState,
  formData: FormData,
): Promise<MaternalActionState> {
  void _prev;
  const patientId = getStr(formData, "patient_id");
  const method = getStr(formData, "method_category");
  if (!patientId || !method) {
    return { status: "error", message: "Select patient and family planning method." };
  }

  const { ok, payload, offline } = await postMaternal("/maternal/family-planning/", {
    patient_id: patientId,
    method_category: method,
    acceptor_type: getStr(formData, "acceptor_type") || "new",
    next_follow_up_date: getStr(formData, "next_follow_up_date") || null,
    confidential_notes: getStr(formData, "confidential_notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not save family planning record.") };

  revalidateMaternal();
  return { status: "success", message: "Confidential family planning record saved." };
}
