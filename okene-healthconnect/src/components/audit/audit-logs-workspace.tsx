"use client";

import { useState } from "react";
import { CheckCircle2, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import type { AuditChainVerifyResult, AuditLogItem } from "@/lib/audit/api";

const ACTION_LABELS: Record<string, string> = {
  AUTH_LOGIN_SUCCESS: "Signed In (Patient Portal)",
  AUTH_LOGIN_FAILED: "Failed Sign-In Attempt",
  AUTH_STAFF_LOGIN_SUCCESS: "Staff Signed In",
  AUTH_STAFF_LOGIN_FAILED: "Failed Staff Sign-In",
  AUTH_STAFF_INACTIVE_BLOCKED: "Deactivated Staff Blocked",
  AUTH_INACTIVE_LOGIN_BLOCKED: "Deactivated Account Blocked",
  AUTH_STAFF_PORTAL_DENIED: "Unauthorized Staff Portal Attempt",
  AUTH_LOGOUT: "Signed Out",
  AUTH_PASSWORD_UPDATED: "Changed Password",
  AUTH_PASSWORD_RECOVERY_REQUESTED: "Requested Password Reset",
  AUTH_PASSWORD_RECOVERY_COMPLETED: "Completed Password Reset",
  PATIENT_SELF_REGISTERED: "Patient Registered Online",
  PATIENT_ONBOARDING_COMPLETED: "Completed Patient Profile",
  PATIENT_REGISTERED: "Registered New Patient",
  PATIENT_DEMOGRAPHICS_UPDATED: "Updated Patient Details",
  STAFF_ACCOUNT_PROVISIONED: "Created Staff Account",
  STAFF_ACCOUNT_UPDATED: "Updated Staff Account",
  STAFF_ACCOUNT_STATUS_CHANGED: "Changed Staff Account Status",
  STAFF_ACCOUNT_DELETED: "Deleted Staff Account",
  APPOINTMENT_BOOKED: "Booked Appointment",
  APPOINTMENT_CHECKED_IN: "Checked In Patient",
  APPOINTMENT_CANCELLED: "Cancelled Appointment",
  APPOINTMENT_RESCHEDULED: "Rescheduled Appointment",
  ELECTRONIC_REFERRAL_ISSUED: "Issued Hospital Referral",
  REFERRAL_STATUS_UPDATED: "Updated Referral Status",
  COUNTER_REFERRAL_RECORDED: "Closed Referral Loop",
  FOLLOWUP_TASK_CREATED: "Scheduled Follow-Up",
  FOLLOWUP_TASK_UPDATED: "Updated Follow-Up",
  NOTIFICATION_DISPATCHED: "Sent Patient Notification",
  TELEHEALTH_SESSION_STARTED: "Started Telehealth Chat",
  TELEHEALTH_CALL_INITIATED: "Started Voice/Video Call",
  PREVENTIVE_ALERT_REVIEWED: "Reviewed Preventive Alert",
  PREVENTIVE_ENGINE_EVALUATED: "Checked Preventive Alerts",
  RECOMMENDATION_RULE_UPDATED: "Updated Clinical Rule",
  GUIDED_TOUR_COMPLETED: "Completed Guided Tour",
  PRODUCTION_CUTOVER_EXECUTED: "System Cutover Executed",
};

const ENTITY_LABELS: Record<string, string> = {
  User: "Staff / User Account",
  Patient: "Patient Record",
  Appointment: "Appointment",
  Visit: "Clinical Visit",
  Referral: "Hospital Referral",
  FollowUpTask: "Follow-Up Task",
  Notification: "Notification",
  PreventiveAlert: "Preventive Alert",
  RecommendationRule: "Clinical Rule",
  TelehealthCallSession: "Telehealth Call",
  Facility: "Healthcare Centre",
  CommunityOutreach: "Community Outreach",
  Household: "Household",
  HouseholdVisit: "Household Visit",
};

function formatActionLabel(action: string): string {
  if (ACTION_LABELS[action]) return ACTION_LABELS[action];
  return action
    .toLowerCase()
    .split("_")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

function formatRoleLabel(role: string): string {
  if (!role) return "System";
  return role
    .split("_")
    .map((w) => (w === "lga" || w === "phc" || w === "chw" ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function formatReadableDetails(details: Record<string, unknown> | null | undefined, entityType: string): string {
  const entityText = ENTITY_LABELS[entityType] || entityType || "System Record";
  if (!details || Object.keys(details).length === 0) return entityText;

  const keyLabels: Record<string, string> = {
    role: "Role",
    roles: "Roles",
    new_role: "Role",
    email: "Email",
    is_active: "Account Active",
    status: "Status",
    assignment_scope: "Assignment Scope",
    portal: "Portal",
    patient_number: "Patient ID",
    referral_number: "Referral No.",
    destination: "Destination",
    urgency: "Urgency",
    channel: "Channel",
    call_type: "Call Type",
    current_step: "Step",
    preferred_ward: "Ward",
    final_diagnosis: "Diagnosis",
  };

  const parts: string[] = [];
  for (const [k, v] of Object.entries(details)) {
    if (v === null || v === undefined || v === "") continue;
    if (k === "facility_ids" && Array.isArray(v)) {
      parts.push(`Centres Assigned: ${v.length}`);
      continue;
    }
    const label =
      keyLabels[k] ||
      k
        .split("_")
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(" ");
    let valText = "";
    if (typeof v === "boolean") {
      valText = v ? "Yes" : "No";
    } else if (Array.isArray(v)) {
      valText = v.map((item) => formatRoleLabel(String(item))).join(", ");
    } else if (k === "role" || k === "new_role") {
      valText = formatRoleLabel(String(v));
    } else {
      valText = String(v).replace(/_/g, " ");
    }
    parts.push(`${label}: ${valText}`);
  }
  return parts.length > 0 ? `${entityText} — ${parts.join(" · ")}` : entityText;
}

export function AuditLogsWorkspace({
  logs,
  chain,
}: {
  logs: AuditLogItem[];
  chain: AuditChainVerifyResult | null;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showTechnical, setShowTechnical] = useState(false);

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action))).sort();
  const uniqueRoles = Array.from(new Set(logs.map((l) => l.actor_role).filter(Boolean))).sort();

  const filtered = logs.filter((l) => {
    if (actionFilter && l.action !== actionFilter) return false;
    if (roleFilter && l.actor_role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const readableAction = formatActionLabel(l.action).toLowerCase();
      const readableDetails = formatReadableDetails(l.details, l.entity_type).toLowerCase();
      const hay = `${l.actor_name} ${l.actor_role} ${readableAction} ${readableDetails} ${l.facility_name}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {chain && (
        <section className="rounded-3xl border border-line bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span
                className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${
                  chain.valid ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                }`}
              >
                {chain.valid ? <CheckCircle2 className="size-5" /> : <ShieldAlert className="size-5" />}
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Security Log Protection:{" "}
                  <span className={chain.valid ? "text-emerald-700" : "text-rose-700"}>
                    {chain.valid ? "Verified & Unchanged" : "Review Required"}
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  All {chain.checked_records} recorded staff and patient activities are intact with no unauthorised edits.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowTechnical((v) => !v)}
              className="h-9 cursor-pointer rounded-full border border-line bg-warm px-4 text-xs font-semibold text-ink hover:bg-soft"
            >
              {showTechnical ? "Hide Technical Codes" : "Show Technical Codes"}
            </button>
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-berry" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">
              Activity History ({filtered.length} of {logs.length} records)
            </h2>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search person, activity, or centre..."
              className="h-10 w-full rounded-2xl border border-line bg-warm pl-9 pr-3 text-xs text-ink outline-none focus:border-berry"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
          >
            <option value="">All Activities</option>
            {uniqueActions.map((a) => (
              <option key={a} value={a}>
                {formatActionLabel(a)}
              </option>
            ))}
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
          >
            <option value="">All User Roles</option>
            {uniqueRoles.map((r) => (
              <option key={r} value={r}>
                {formatRoleLabel(r)}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-warm p-6 text-center text-sm text-muted">
            No activity records match your search or filter.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2.5 pr-4 font-semibold">Date &amp; Time</th>
                  <th className="py-2.5 pr-4 font-semibold">Person &amp; Role</th>
                  <th className="py-2.5 pr-4 font-semibold">Activity</th>
                  <th className="py-2.5 pr-4 font-semibold">Healthcare Centre</th>
                  <th className="py-2.5 pr-4 font-semibold">Summary</th>
                  {showTechnical && <th className="py-2.5 font-semibold">Technical Ref</th>}
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id} className="border-b border-line/60 align-top last:border-0">
                    <td className="py-3 pr-4 whitespace-nowrap text-muted">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 pr-4">
                      <p className="font-bold text-ink">{log.actor_name}</p>
                      <p className="text-[11px] text-muted">{formatRoleLabel(log.actor_role)}</p>
                    </td>
                    <td className="py-3 pr-4">
                      <span className="inline-block rounded-full bg-blush px-2.5 py-1 text-[11px] font-bold text-berry">
                        {formatActionLabel(log.action)}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-ink">{log.facility_name || "All Okene LGA"}</td>
                    <td className="py-3 pr-4 text-ink">
                      {formatReadableDetails(log.details, log.entity_type)}
                    </td>
                    {showTechnical && (
                      <td className="py-3 font-mono text-[10px] text-muted">
                        #{log.sequence_no} · {log.record_hash.slice(0, 10)}…
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
