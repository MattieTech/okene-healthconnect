"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type ClinicalActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_CLINICAL_ACTION_STATE: ClinicalActionState = { status: "idle" };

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

function revalidateClinicalViews(patientId?: string) {
  revalidatePath("/consultations");
  revalidatePath("/disease-management");
  revalidatePath("/appointments");
  revalidatePath("/doctor/dashboard");
  revalidatePath("/nurse/dashboard");
  if (patientId) {
    revalidatePath(`/patients/${patientId}`);
    revalidatePath(`/disease-management/chronic/${patientId}`);
  }
}

export async function recordVitalSignsAction(
  _prev: ClinicalActionState,
  formData: FormData,
): Promise<ClinicalActionState> {
  void _prev;
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired. Please sign in again." };

  const patientId = getStr(formData, "patient_id");
  if (!patientId) return { status: "error", message: "Select a patient before recording vital signs." };

  const body = {
    patient_id: patientId,
    systolic_bp: getOptNum(formData, "systolic_bp"),
    diastolic_bp: getOptNum(formData, "diastolic_bp"),
    temperature_c: getOptNum(formData, "temperature_c"),
    pulse_bpm: getOptNum(formData, "pulse_bpm"),
    respiratory_rate: getOptNum(formData, "respiratory_rate"),
    spo2_pct: getOptNum(formData, "spo2_pct"),
    weight_kg: getOptNum(formData, "weight_kg"),
    height_cm: getOptNum(formData, "height_cm"),
    blood_glucose_mmol: getOptNum(formData, "blood_glucose_mmol"),
    glucose_context: getStr(formData, "glucose_context"),
  };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/consultations/vitals/`, {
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
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not save vital signs.") };
    }
    const flags = Array.isArray(payload?.abnormal_flags) ? (payload.abnormal_flags as string[]) : [];
    revalidateClinicalViews(patientId);
    return {
      status: "success",
      message:
        flags.length > 0
          ? `Vital signs saved with clinical alert flags: ${flags.join("; ")}.`
          : "Vital signs recorded cleanly (all observations within normal primary care thresholds).",
    };
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }
}

export async function recordConsultationAction(
  _prev: ClinicalActionState,
  formData: FormData,
): Promise<ClinicalActionState> {
  void _prev;
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired. Please sign in again." };

  const patientId = getStr(formData, "patient_id");
  const chiefComplaint = getStr(formData, "chief_complaint");
  if (!patientId || chiefComplaint.length < 3) {
    return { status: "error", message: "Select a patient and enter the presenting complaint." };
  }

  const systolic = getOptNum(formData, "systolic_bp");
  const diastolic = getOptNum(formData, "diastolic_bp");
  const temp = getOptNum(formData, "temperature_c");
  const pulse = getOptNum(formData, "pulse_bpm");
  const weight = getOptNum(formData, "weight_kg");
  const height = getOptNum(formData, "height_cm");
  const glucose = getOptNum(formData, "blood_glucose_mmol");

  const hasVitals = [systolic, diastolic, temp, pulse, weight, height, glucose].some((x) => x !== null);
  const vitals = hasVitals
    ? {
        patient_id: patientId,
        systolic_bp: systolic,
        diastolic_bp: diastolic,
        temperature_c: temp,
        pulse_bpm: pulse,
        weight_kg: weight,
        height_cm: height,
        blood_glucose_mmol: glucose,
        glucose_context: getStr(formData, "glucose_context"),
      }
    : null;

  const diagTitle = getStr(formData, "diagnosis_title");
  const diagCat = getStr(formData, "disease_category");
  const diagnoses =
    diagTitle && diagCat
      ? [
          {
            disease_category: diagCat,
            icd_code: getStr(formData, "icd_code"),
            certainty: getStr(formData, "certainty") || "confirmed",
            title: diagTitle,
            is_chronic_enrolled: formData.get("is_chronic_enrolled") === "on",
            medication_adherence: getStr(formData, "medication_adherence"),
            next_review_date: getStr(formData, "follow_up_date") || null,
            sensitivity_level: getStr(formData, "sensitivity_level") || "standard",
          },
        ]
      : [];

  const rxDrugId = getStr(formData, "rx_drug_id");
  const rxDosage = getStr(formData, "rx_dosage");
  const rxQty = getOptNum(formData, "rx_quantity");
  const rxDays = getOptNum(formData, "rx_duration_days") || 5;
  const prescriptionItems =
    rxDrugId && rxDosage && rxQty
      ? [
          {
            drug_id: rxDrugId,
            dosage_instruction: rxDosage,
            frequency: getStr(formData, "rx_frequency") || "BD",
            duration_days: rxDays,
            quantity_prescribed: rxQty,
          },
        ]
      : [];

  const appointmentId = getStr(formData, "appointment_id");
  const followUpDate = getStr(formData, "follow_up_date");

  const body = {
    patient_id: patientId,
    appointment_id: appointmentId || null,
    visit_type: getStr(formData, "visit_type") || "outpatient",
    sensitivity_level: getStr(formData, "sensitivity_level") || "standard",
    chief_complaint: chiefComplaint,
    history_of_present_illness: getStr(formData, "history_of_present_illness"),
    physical_examination: getStr(formData, "physical_examination"),
    clinical_assessment: getStr(formData, "clinical_assessment"),
    treatment_plan: getStr(formData, "treatment_plan"),
    follow_up_date: followUpDate || null,
    outcome: getStr(formData, "outcome") || "treated_outpatient",
    complete_appointment: formData.get("complete_appointment") === "on",
    vitals,
    diagnoses,
    prescription_items: prescriptionItems,
    prescription_notes: getStr(formData, "prescription_notes"),
  };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/consultations/visits/`, {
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
    if (!res.ok) {
      return { status: "error", message: firstApiError(payload, "Could not save clinical consultation.") };
    }

    revalidateClinicalViews(patientId);
    return {
      status: "success",
      message: `Consultation ${String(payload?.visit_number ?? "")} documented and synced to patient EHR.`,
    };
  } catch {
    return { status: "error", message: "Backend API server is unreachable." };
  }
}
