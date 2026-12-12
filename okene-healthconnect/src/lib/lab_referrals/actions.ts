"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type LabRefActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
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

async function postApi(path: string, body: Record<string, unknown>) {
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

export async function createLabRequestAction(
  _prev: LabRefActionState,
  formData: FormData,
): Promise<LabRefActionState> {
  void _prev;
  const patientId = getStr(formData, "patient_id");
  const testCode = getStr(formData, "test_code");
  const testName = getStr(formData, "test_name");
  if (!patientId || !testCode || !testName) {
    return { status: "error", message: "Patient, test code, and test name are required." };
  }

  const { ok, payload, offline } = await postApi("/laboratory/requests/", {
    patient_id: patientId,
    test_code: testCode,
    test_name: testName,
    priority: getStr(formData, "priority") || "routine",
    clinical_indication: getStr(formData, "clinical_indication"),
    external_lab_facility: getStr(formData, "external_lab_facility"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not submit lab request.") };

  revalidatePath("/laboratory");
  revalidatePath("/lab/dashboard");
  return {
    status: "success",
    message:
      payload?.status === "referred_external"
        ? `Facility has no internal lab — automatically routed to ${String(payload.external_lab_facility)}.`
        : "Laboratory test request queued.",
  };
}

export async function updateLabStatusAction(formData: FormData): Promise<void> {
  const id = getStr(formData, "request_id");
  const st = getStr(formData, "status");
  if (!id || !st) return;
  await postApi(`/laboratory/requests/${encodeURIComponent(id)}/status/`, { status: st });
  revalidatePath("/laboratory");
}

export async function recordLabResultAction(
  _prev: LabRefActionState,
  formData: FormData,
): Promise<LabRefActionState> {
  void _prev;
  const id = getStr(formData, "request_id");
  const resultValue = getStr(formData, "result_value");
  if (!id || !resultValue) {
    return { status: "error", message: "Result value is required." };
  }

  const isAbnormal = formData.get("is_abnormal") === "on";
  const { ok, payload, offline } = await postApi(`/laboratory/requests/${encodeURIComponent(id)}/result/`, {
    result_value: resultValue,
    unit: getStr(formData, "unit"),
    reference_range: getStr(formData, "reference_range"),
    is_abnormal: isAbnormal,
    interpretation_notes: getStr(formData, "interpretation_notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not save lab result.") };

  revalidatePath("/laboratory");
  revalidatePath("/lab/dashboard");
  return {
    status: "success",
    message: isAbnormal
      ? "Abnormal result recorded — ordering clinician notified & follow-up task created."
      : "Laboratory result recorded and clinician notified.",
  };
}

export async function createReferralAction(
  _prev: LabRefActionState,
  formData: FormData,
): Promise<LabRefActionState> {
  void _prev;
  const patientId = getStr(formData, "patient_id");
  const destId = getStr(formData, "destination_facility_id");
  const reason = getStr(formData, "reason_for_referral");
  const diag = getStr(formData, "provisional_diagnosis");
  const summary = getStr(formData, "clinical_summary");
  if (!patientId || !destId || !reason || !diag || !summary) {
    return { status: "error", message: "Patient, destination, diagnosis, reason, and summary are required." };
  }

  const { ok, payload, offline } = await postApi("/referrals/", {
    patient_id: patientId,
    destination_facility_id: destId,
    urgency: getStr(formData, "urgency") || "urgent",
    reason_for_referral: reason,
    provisional_diagnosis: diag,
    clinical_summary: summary,
    pre_referral_treatment: getStr(formData, "pre_referral_treatment"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not issue referral.") };

  revalidatePath("/referrals");
  revalidatePath("/doctor/dashboard");
  return {
    status: "success",
    message: `Electronic referral ${String(payload?.referral_number ?? "")} issued and ready for printing.`,
  };
}

export async function updateReferralStatusAction(formData: FormData): Promise<void> {
  const id = getStr(formData, "referral_id");
  const st = getStr(formData, "status");
  const rejectionReason = getStr(formData, "rejection_reason");
  if (!id || !st) return;
  await postApi(`/referrals/${encodeURIComponent(id)}/status/`, {
    status: st,
    ...(rejectionReason ? { rejection_reason: rejectionReason } : {}),
  });
  revalidatePath("/referrals");
}

export async function recordCounterReferralAction(
  _prev: LabRefActionState,
  formData: FormData,
): Promise<LabRefActionState> {
  void _prev;
  const id = getStr(formData, "referral_id");
  const clinician = getStr(formData, "receiving_clinician_name");
  const finalDiag = getStr(formData, "final_diagnosis");
  const treatment = getStr(formData, "treatment_provided");
  const plan = getStr(formData, "phc_follow_up_plan");
  if (!id || !clinician || !finalDiag || !treatment || !plan) {
    return { status: "error", message: "All counter-referral outcome fields are required." };
  }

  const { ok, payload, offline } = await postApi(`/referrals/${encodeURIComponent(id)}/counter-referral/`, {
    receiving_clinician_name: clinician,
    final_diagnosis: finalDiag,
    treatment_provided: treatment,
    phc_follow_up_plan: plan,
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not save counter-referral.") };

  revalidatePath("/referrals");
  return { status: "success", message: "Counter-referral feedback saved and PHC referral loop closed." };
}
