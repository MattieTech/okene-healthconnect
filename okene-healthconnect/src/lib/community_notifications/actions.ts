"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type CommunityActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_COMMUNITY_STATE: CommunityActionState = { status: "idle" };

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function getInt(formData: FormData, key: string, fallback = 0): number {
  const raw = getStr(formData, key);
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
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

async function postApi(path: string, body: Record<string, unknown>, requireAuth = true) {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (requireAuth && !token) return { ok: false, payload: { detail: "Session expired." }, offline: false };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (token) headers.Authorization = `Bearer ${token}`;

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, payload, offline: false };
  } catch {
    return { ok: false, payload: null, offline: true };
  }
}

export async function createHouseholdAction(
  _prev: CommunityActionState,
  formData: FormData,
): Promise<CommunityActionState> {
  void _prev;
  const ward = getStr(formData, "ward");
  const community = getStr(formData, "community");
  const head = getStr(formData, "head_of_household_name");
  if (!ward || !community || !head) {
    return { status: "error", message: "Ward, community, and head of household are required." };
  }

  const { ok, payload, offline } = await postApi("/community/households/", {
    ward,
    community,
    head_of_household_name: head,
    phone: getStr(formData, "phone"),
    address_landmark: getStr(formData, "address_landmark"),
    has_treated_mosquito_nets: formData.get("has_treated_mosquito_nets") === "on",
    water_source: getStr(formData, "water_source"),
    sanitation_type: getStr(formData, "sanitation_type"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not register household.") };

  revalidatePath("/community");
  return {
    status: "success",
    message: `Household ${String(payload?.household_code ?? "")} registered.`,
  };
}

export async function createOutreachAction(
  _prev: CommunityActionState,
  formData: FormData,
): Promise<CommunityActionState> {
  void _prev;
  const title = getStr(formData, "title");
  const ward = getStr(formData, "ward");
  const community = getStr(formData, "community");
  const scheduledDate = getStr(formData, "scheduled_date");
  if (!title || !ward || !community || !scheduledDate) {
    return { status: "error", message: "Title, ward, community, and date are required." };
  }

  const { ok, payload, offline } = await postApi("/community/outreaches/", {
    title,
    ward,
    community,
    activity_type: getStr(formData, "activity_type") || "outreach_clinic",
    scheduled_date: scheduledDate,
    summary_notes: getStr(formData, "summary_notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not schedule outreach.") };

  revalidatePath("/community");
  return { status: "success", message: "Community outreach scheduled." };
}

export async function completeOutreachAction(
  _prev: CommunityActionState,
  formData: FormData,
): Promise<CommunityActionState> {
  void _prev;
  const id = getStr(formData, "outreach_id");
  if (!id) return { status: "error", message: "Missing outreach ID." };

  const { ok, payload, offline } = await postApi(`/community/outreaches/${encodeURIComponent(id)}/complete/`, {
    participants_count: getInt(formData, "participants_count", 0),
    screened_count: getInt(formData, "screened_count", 0),
    referrals_generated: getInt(formData, "referrals_generated", 0),
    summary_notes: getStr(formData, "summary_notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not complete outreach.") };

  revalidatePath("/community");
  return { status: "success", message: "Outreach report saved and marked completed." };
}

export async function logHouseholdVisitAction(
  _prev: CommunityActionState,
  formData: FormData,
): Promise<CommunityActionState> {
  void _prev;
  const householdId = getStr(formData, "household_id");
  const visitDate = getStr(formData, "visit_date");
  const purpose = getStr(formData, "purpose");
  if (!householdId || !visitDate || !purpose) {
    return { status: "error", message: "Household, visit date, and purpose are required." };
  }

  const { ok, payload, offline } = await postApi("/community/visits/", {
    household_id: householdId,
    visit_date: visitDate,
    purpose,
    pregnant_women_identified: getInt(formData, "pregnant_women_identified", 0),
    under_five_children_checked: getInt(formData, "under_five_children_checked", 0),
    findings: getStr(formData, "findings"),
    follow_up_required: formData.get("follow_up_required") === "on",
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not log household visit.") };

  revalidatePath("/community");
  return { status: "success", message: "Household visit logged." };
}

export async function sendPatientNotificationAction(
  _prev: CommunityActionState,
  formData: FormData,
): Promise<CommunityActionState> {
  void _prev;
  const patientId = getStr(formData, "patient_id");
  const message = getStr(formData, "message");
  if (!patientId || !message) {
    return { status: "error", message: "Patient and message body are required." };
  }

  const { ok, payload, offline } = await postApi("/notifications/send/", {
    patient_id: patientId,
    channel: getStr(formData, "channel") || "sms",
    language: getStr(formData, "language") || "en",
    notification_type: getStr(formData, "notification_type") || "health_reminder",
    subject: getStr(formData, "subject"),
    message,
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not dispatch notification.") };

  revalidatePath("/education");
  return { status: "success", message: "Notification dispatched and logged to patient record." };
}

export async function markNotificationReadAction(formData: FormData): Promise<void> {
  const id = getStr(formData, "notification_id");
  if (!id) return;
  await postApi(`/notifications/inbox/${encodeURIComponent(id)}/read/`, {});
  revalidatePath("/education");
}

export async function submitPatientFeedbackAction(
  _prev: CommunityActionState,
  formData: FormData,
): Promise<CommunityActionState> {
  void _prev;
  const facilityId = getStr(formData, "facility_id");
  if (!facilityId) return { status: "error", message: "Please select an Okene PHC facility." };

  const { ok, payload, offline } = await postApi(
    "/notifications/feedback/",
    {
      facility_id: facilityId,
      is_anonymous: formData.get("is_anonymous") === "on",
      waiting_time_rating: getInt(formData, "waiting_time_rating", 4),
      staff_responsiveness_rating: getInt(formData, "staff_responsiveness_rating", 4),
      medicine_availability_rating: getInt(formData, "medicine_availability_rating", 4),
      cleanliness_rating: getInt(formData, "cleanliness_rating", 4),
      accessibility_rating: getInt(formData, "accessibility_rating", 4),
      overall_rating: getInt(formData, "overall_rating", 4),
      comments: getStr(formData, "comments"),
    },
    false,
  );

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not submit feedback.") };

  revalidatePath("/education");
  return { status: "success", message: "Thank you — your service quality feedback has been recorded." };
}
