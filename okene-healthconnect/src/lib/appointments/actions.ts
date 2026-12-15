"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type AppointmentActionState = {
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

async function callAppointmentApi(
  path: string,
  method: "POST" | "PATCH",
  body?: Record<string, unknown>,
): Promise<{ ok: boolean; payload: Record<string, unknown> | null; offline?: boolean }> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { ok: false, payload: { detail: "Your session has expired. Please sign in again." } };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, payload };
  } catch {
    return { ok: false, payload: null, offline: true };
  }
}

function revalidateAppointmentViews() {
  revalidatePath("/appointments");
  revalidatePath("/patient/appointments");
  revalidatePath("/patient/dashboard");
  revalidatePath("/records/dashboard");
  revalidatePath("/nurse/dashboard");
  revalidatePath("/doctor/dashboard");
  revalidatePath("/waiting-room");
}

export async function bookAppointmentAction(
  _prev: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const serviceId = getStr(formData, "service_id");
  const scheduledDate = getStr(formData, "scheduled_date");
  if (!serviceId || !scheduledDate) {
    return { status: "error", message: "Service category and appointment date are required." };
  }

  const patientId = getStr(formData, "patient_id");
  const facilityId = getStr(formData, "facility_id");
  const scheduledTime = getStr(formData, "scheduled_time");

  const bookingChannel = getStr(formData, "booking_channel");

  const body: Record<string, unknown> = {
    service_id: serviceId,
    scheduled_date: scheduledDate,
    scheduled_time: scheduledTime || null,
    priority_tier: getStr(formData, "priority_tier") || "scheduled",
    reason: getStr(formData, "reason"),
    immediate_checkin: formData.get("immediate_checkin") === "on",
  };
  if (bookingChannel) body.booking_channel = bookingChannel;
  if (patientId) body.patient_id = patientId;
  if (facilityId) body.facility_id = facilityId;

  const { ok, payload, offline } = await callAppointmentApi("/appointments/", "POST", body);
  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not book appointment.") };

  const tokenText = typeof payload?.queue_token === "string" && payload.queue_token ? ` (Token: ${payload.queue_token})` : "";
  revalidateAppointmentViews();
  return { status: "success", message: `Appointment saved${tokenText}.` };
}

export async function checkInAppointmentAction(formData: FormData): Promise<void> {
  const id = getStr(formData, "appointment_id");
  if (!id) return;
  await callAppointmentApi(`/appointments/${encodeURIComponent(id)}/check-in/`, "POST");
  revalidateAppointmentViews();
}

export async function triageAppointmentAction(
  _prev: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const id = getStr(formData, "appointment_id");
  const priorityTier = getStr(formData, "priority_tier");
  if (!id || !priorityTier) return { status: "error", message: "Select triage priority tier." };

  const { ok, payload, offline } = await callAppointmentApi(
    `/appointments/${encodeURIComponent(id)}/triage/`,
    "POST",
    {
      priority_tier: priorityTier,
      reason_note: getStr(formData, "reason_note"),
    },
  );
  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Triage update failed.") };

  revalidateAppointmentViews();
  return { status: "success", message: "Triage priority updated and queue re-ordered." };
}

export async function startConsultationAction(formData: FormData): Promise<void> {
  const id = getStr(formData, "appointment_id");
  if (!id) return;
  await callAppointmentApi(`/appointments/${encodeURIComponent(id)}/start-consultation/`, "POST");
  revalidateAppointmentViews();
}

export async function completeConsultationAction(formData: FormData): Promise<void> {
  const id = getStr(formData, "appointment_id");
  if (!id) return;
  await callAppointmentApi(`/appointments/${encodeURIComponent(id)}/complete/`, "POST");
  revalidateAppointmentViews();
}

export async function rescheduleAppointmentAction(
  _prev: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const id = getStr(formData, "appointment_id");
  const scheduledDate = getStr(formData, "scheduled_date");
  if (!id || !scheduledDate) return { status: "error", message: "Select a new appointment date." };

  const { ok, payload, offline } = await callAppointmentApi(
    `/appointments/${encodeURIComponent(id)}/reschedule/`,
    "POST",
    {
      scheduled_date: scheduledDate,
      scheduled_time: getStr(formData, "scheduled_time") || null,
      reason: getStr(formData, "reason"),
    },
  );
  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Unable to reschedule appointment.") };

  revalidateAppointmentViews();
  return { status: "success", message: "Appointment rescheduled successfully." };
}

export async function cancelAppointmentAction(
  _prev: AppointmentActionState,
  formData: FormData,
): Promise<AppointmentActionState> {
  const id = getStr(formData, "appointment_id");
  const reason = getStr(formData, "cancellation_reason");
  if (!id || reason.length < 3) {
    return { status: "error", message: "Provide a brief cancellation reason (at least 3 characters)." };
  }

  const { ok, payload, offline } = await callAppointmentApi(
    `/appointments/${encodeURIComponent(id)}/cancel/`,
    "POST",
    { cancellation_reason: reason },
  );
  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Unable to cancel appointment.") };

  revalidateAppointmentViews();
  return { status: "success", message: "Appointment cancelled." };
}

export async function processMissedAppointmentsAction(
  _prev: AppointmentActionState,
): Promise<AppointmentActionState> {
  void _prev;
  const { ok, payload, offline } = await callAppointmentApi("/appointments/process-missed/", "POST");
  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not process missed appointments.") };

  revalidateAppointmentViews();
  return {
    status: "success",
    message: `Missed-visit sweep complete: ${payload?.marked_missed ?? 0} marked missed, ${payload?.follow_up_tasks_created ?? 0} follow-up tasks, ${payload?.preventive_alerts_created ?? 0} preventive alerts.`,
  };
}
