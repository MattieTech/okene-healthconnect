"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type TelehealthActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  sessionId?: string;
};

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

export async function startTelehealthSessionAction(
  _prev: TelehealthActionState,
  formData: FormData,
): Promise<TelehealthActionState> {
  void _prev;
  const complaint = getStr(formData, "chief_complaint");
  if (!complaint) return { status: "error", message: "Please describe your symptoms or reason for consultation." };

  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired." };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/consultations/telehealth/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify({
        patient_id: getStr(formData, "patient_id") || undefined,
        chief_complaint: complaint,
        initial_message: getStr(formData, "initial_message"),
        mode: getStr(formData, "mode") || "text",
      }),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return {
        status: "error",
        message: typeof payload?.detail === "string" ? payload.detail : "Could not start telehealth session.",
      };
    }
    revalidatePath("/telehealth");
    return {
      status: "success",
      message: `Remote consultation ${String(payload?.visit_number ?? "")} started.`,
      sessionId: typeof payload?.id === "string" ? payload.id : undefined,
    };
  } catch {
    return { status: "error", message: "Backend API server unreachable." };
  }
}

export async function sendTelehealthMessageAction(
  _prev: TelehealthActionState,
  formData: FormData,
): Promise<TelehealthActionState> {
  void _prev;
  const visitId = getStr(formData, "visit_id");
  const text = getStr(formData, "message_text");
  if (!visitId || !text) return { status: "error", message: "Message text is required." };

  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { status: "error", message: "Session expired." };

  try {
    const res = await fetch(
      `${getBackendApiBaseUrl()}/consultations/telehealth/${encodeURIComponent(visitId)}/messages/`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
        body: JSON.stringify({
          message_text: text,
          mode: getStr(formData, "mode") || "text",
          mark_completed: formData.get("mark_completed") === "on",
          treatment_plan: getStr(formData, "treatment_plan"),
        }),
        cache: "no-store",
      },
    );
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    if (!res.ok) {
      return {
        status: "error",
        message: typeof payload?.detail === "string" ? payload.detail : "Could not send message.",
      };
    }
    revalidatePath("/telehealth");
    return { status: "success", message: "Message sent." };
  } catch {
    return { status: "error", message: "Backend API server unreachable." };
  }
}
