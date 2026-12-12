"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type AnalyticsActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

async function authRequest(path: string, method: "POST" | "PATCH", body: Record<string, unknown>) {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { ok: false, payload: { detail: "Session expired." } };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      method,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, payload };
  } catch {
    return { ok: false, payload: { detail: "Backend server unreachable." } };
  }
}

export async function evaluateRulesAction(
  _prev: AnalyticsActionState,
  formData: FormData,
): Promise<AnalyticsActionState> {
  void _prev;
  void formData;
  const { ok, payload } = await authRequest("/recommendations/evaluate/", "POST", {});
  if (!ok) {
    return {
      status: "error",
      message: typeof payload?.detail === "string" ? payload.detail : "Could not run rule evaluation.",
    };
  }
  revalidatePath("/analytics");
  return {
    status: "success",
    message: `Preventive rule sweep completed: ${String(payload?.new_alerts_created ?? 0)} new alert(s) generated.`,
  };
}

export async function reviewAlertAction(
  _prev: AnalyticsActionState,
  formData: FormData,
): Promise<AnalyticsActionState> {
  void _prev;
  const id = getStr(formData, "alert_id");
  const st = getStr(formData, "status") || "reviewed_actioned";
  if (!id) return { status: "error", message: "Missing alert ID." };

  const { ok, payload } = await authRequest(`/recommendations/alerts/${encodeURIComponent(id)}/review/`, "POST", {
    status: st,
    review_notes: getStr(formData, "review_notes"),
  });
  if (!ok) {
    return {
      status: "error",
      message: typeof payload?.detail === "string" ? payload.detail : "Could not update alert.",
    };
  }
  revalidatePath("/analytics");
  return { status: "success", message: "Alert review recorded." };
}

export async function updateRuleConfigAction(
  _prev: AnalyticsActionState,
  formData: FormData,
): Promise<AnalyticsActionState> {
  void _prev;
  const code = getStr(formData, "rule_code");
  const thresholdRaw = getStr(formData, "threshold_json");
  if (!code) return { status: "error", message: "Missing rule code." };

  let parsedThreshold: Record<string, unknown> = {};
  try {
    parsedThreshold = JSON.parse(thresholdRaw) as Record<string, unknown>;
  } catch {
    return { status: "error", message: "Threshold configuration must be valid JSON." };
  }

  const { ok, payload } = await authRequest(`/recommendations/rules/${encodeURIComponent(code)}/`, "PATCH", {
    threshold_config: parsedThreshold,
    is_active: formData.get("is_active") === "on",
    approved_by_role: getStr(formData, "approved_by_role"),
  });
  if (!ok) {
    return {
      status: "error",
      message: typeof payload?.detail === "string" ? payload.detail : "Could not update rule.",
    };
  }
  revalidatePath("/analytics");
  return { status: "success", message: `Rule ${code} threshold updated and audit-logged.` };
}

export async function createFollowUpAction(
  _prev: AnalyticsActionState,
  formData: FormData,
): Promise<AnalyticsActionState> {
  void _prev;
  const patientId = getStr(formData, "patient_id");
  const reason = getStr(formData, "reason");
  if (!patientId || !reason) {
    return { status: "error", message: "Patient and follow-up reason are required." };
  }
  const { ok, payload } = await authRequest("/recommendations/followups/", "POST", {
    patient_id: patientId,
    task_type: getStr(formData, "task_type") || "chronic_disease_review",
    priority: getStr(formData, "priority") || "normal",
    due_date: getStr(formData, "due_date"),
    reason,
    assigned_to: getStr(formData, "assigned_to") || null,
  });
  if (!ok) {
    return {
      status: "error",
      message: typeof payload?.detail === "string" ? payload.detail : "Could not schedule follow-up.",
    };
  }
  revalidatePath("/analytics");
  return { status: "success", message: "Follow-up task scheduled and patient notified." };
}

export async function updateFollowUpAction(
  _prev: AnalyticsActionState,
  formData: FormData,
): Promise<AnalyticsActionState> {
  void _prev;
  const id = getStr(formData, "followup_id");
  if (!id) return { status: "error", message: "Missing follow-up task ID." };

  const body: Record<string, unknown> = {};
  const st = getStr(formData, "status");
  if (st) body.status = st;
  const due = getStr(formData, "due_date");
  if (due) body.due_date = due;
  const notes = getStr(formData, "outcome_notes");
  if (notes) body.outcome_notes = notes;
  if (formData.get("escalate") === "1") body.escalate = true;

  const { ok, payload } = await authRequest(`/recommendations/followups/${encodeURIComponent(id)}/`, "PATCH", body);
  if (!ok) {
    return {
      status: "error",
      message: typeof payload?.detail === "string" ? payload.detail : "Could not update follow-up.",
    };
  }
  revalidatePath("/analytics");
  return { status: "success", message: "Follow-up task updated." };
}
