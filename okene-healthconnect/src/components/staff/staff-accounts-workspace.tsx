"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Pencil,
  Search,
  ShieldAlert,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import { routes } from "@/config/site";
import type { FacilitySummary } from "@/lib/appointments/types";
import {
  createStaffAccountAction,
  deleteStaffAccountAction,
  toggleStaffActiveAction,
  updateStaffAccountAction,
} from "@/lib/staff_accounts/actions";
import type { StaffAccountItem } from "@/lib/staff_accounts/types";
import { ActionToastFeedback } from "@/components/ui/toast-provider";

type StaffAccountsWorkspaceProps = {
  staff: StaffAccountItem[];
  facilities: FacilitySummary[];
  currentUserId: string;
  isSystemAdmin: boolean;
  initialFilter?: "all" | "active" | "inactive";
};

const STAFF_ROLE_OPTIONS = [
  { value: "clinician", label: "Medical Officer / Clinician" },
  { value: "nurse_midwife", label: "Nurse / Midwife" },
  { value: "chw", label: "Community Health Worker" },
  { value: "pharmacist", label: "Pharmacist / Drug Dispenser" },
  { value: "lab_personnel", label: "Laboratory Personnel" },
  { value: "records_officer", label: "Medical Records Officer" },
  { value: "phc_admin", label: "PHC Administrator" },
  { value: "lga_supervisor", label: "LGA Health Supervisor" },
  { value: "system_admin", label: "System Administrator" },
];

function StaffRow({
  s,
  facilities,
  availableRoles,
  currentUserId,
  isSystemAdmin,
}: {
  s: StaffAccountItem;
  facilities: FacilitySummary[];
  availableRoles: typeof STAFF_ROLE_OPTIONS;
  currentUserId: string;
  isSystemAdmin: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [editScope, setEditScope] = useState<"facility" | "multi_facility" | "lga_wide">(
    s.assignment_scope ?? "facility",
  );
  const [editPrimaryRole, setEditPrimaryRole] = useState(s.role);

  const [toggleState, toggleAction, togglePending] = useActionState(toggleStaffActiveAction, { status: "idle" });
  const [editState, editAction, editPending] = useActionState(updateStaffAccountAction, { status: "idle" });
  const [delState, delAction, delPending] = useActionState(deleteStaffAccountAction, { status: "idle" });

  const rolesDisplay =
    s.roles_display && s.roles_display.length > 0
      ? s.roles_display
      : [{ code: s.role, label: s.role_label }];
  const assignedFacIds = s.assigned_facility_ids ?? (s.facility ? [s.facility] : []);
  const secondarySet = new Set(s.secondary_roles ?? []);

  return (
    <div className="glass-panel rounded-2xl p-4 text-xs">
      <ActionToastFeedback state={toggleState} successTitle="Account Status Updated" />
      <ActionToastFeedback state={editState} successTitle="Staff Account Updated" />
      <ActionToastFeedback state={delState} successTitle="Staff Account Deleted" />
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-ink">
              {s.first_name} {s.last_name}
            </span>
            {rolesDisplay.map((r, idx) => (
              <span
                key={r.code}
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                  idx === 0 ? "bg-blush text-berry" : "border border-berry/25 bg-white text-berry"
                }`}
              >
                {r.label}
                {idx === 0 && rolesDisplay.length > 1 ? " (Primary)" : ""}
              </span>
            ))}
            {s.is_active ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                <CheckCircle2 className="size-3" aria-hidden="true" />
                Active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                <ShieldAlert className="size-3" aria-hidden="true" />
                Deactivated
              </span>
            )}
          </div>
          <p className="mt-1 text-muted">
            {s.email || "—"} {s.phone ? `· ${s.phone}` : ""}
          </p>
          <p className="mt-0.5 text-ink">
            <span className="font-semibold">Assigned Centre(s):</span>{" "}
            {s.assignment_label || s.facility_name || "No Assigned Healthcare Centre"}
            {s.assigned_ward ? ` · Ward: ${s.assigned_ward}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditing((v) => !v);
              setConfirmDelete(false);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-soft"
          >
            <Pencil className="size-3" aria-hidden="true" />
            <span>{editing ? "Close" : "Edit"}</span>
          </button>

          {s.id !== currentUserId && (
            <>
              <form action={toggleAction}>
                <input type="hidden" name="staff_id" value={s.id} />
                <button
                  type="submit"
                  disabled={togglePending}
                  className={`h-8 cursor-pointer rounded-full border px-3 text-xs font-semibold disabled:opacity-60 ${
                    s.is_active
                      ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                      : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  }`}
                >
                  {togglePending ? "Saving..." : s.is_active ? "Deactivate" : "Reactivate"}
                </button>
              </form>

              {isSystemAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmDelete((v) => !v);
                    setEditing(false);
                  }}
                  className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-rose-200 bg-white px-3 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="size-3" aria-hidden="true" />
                  <span>Delete</span>
                </button>
              )}
            </>
          )}
        </div>
      </div>

      {(toggleState.status !== "idle" || delState.status !== "idle") && (
        <p
          role="status"
          className={`mt-2 text-xs font-semibold ${
            toggleState.status === "error" || delState.status === "error" ? "text-rose-700" : "text-emerald-700"
          }`}
        >
          {delState.message || toggleState.message}
        </p>
      )}

      {confirmDelete && isSystemAdmin && (
        <form
          action={delAction}
          className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50/70 p-3"
        >
          <input type="hidden" name="staff_id" value={s.id} />
          <p className="text-xs font-semibold text-rose-900">
            Permanently delete {s.first_name} {s.last_name}? Accounts with clinical or audit history must be
            deactivated instead.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="h-8 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={delPending}
              className="h-8 rounded-full bg-rose-600 px-4 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {delPending ? "Deleting..." : "Confirm Permanent Delete"}
            </button>
          </div>
        </form>
      )}

      {editing && (
        <form action={editAction} className="mt-4 space-y-4 rounded-2xl border border-line bg-white p-4">
          <input type="hidden" name="staff_id" value={s.id} />
          {editState.status !== "idle" && editState.message && (
            <div
              role="status"
              className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                editState.status === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {editState.message}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink">First Name</span>
              <input
                name="first_name"
                required
                defaultValue={s.first_name}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink">Last Name</span>
              <input
                name="last_name"
                required
                defaultValue={s.last_name}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink">Email Address</span>
              <input
                type="email"
                name="email"
                required
                defaultValue={s.email ?? ""}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink">Phone Number</span>
              <input
                name="phone"
                defaultValue={s.phone ?? ""}
                placeholder="+234803..."
                className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
              />
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink">Primary Role</span>
              <select
                name="role"
                value={editPrimaryRole}
                onChange={(e) => setEditPrimaryRole(e.target.value)}
                disabled={s.id === currentUserId}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs disabled:opacity-60"
              >
                {availableRoles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink">Assigned Ward</span>
              <input
                name="assigned_ward"
                defaultValue={s.assigned_ward}
                className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
              />
            </label>
          </div>

          {s.id !== currentUserId && (
            <div>
              <p className="text-[11px] font-semibold text-ink">Secondary Roles (optional)</p>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {availableRoles
                  .filter((r) => r.value !== editPrimaryRole)
                  .map((r) => (
                    <label
                      key={r.value}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line bg-warm px-3 py-1 text-[11px] font-medium"
                    >
                      <input
                        type="checkbox"
                        name="secondary_roles"
                        value={r.value}
                        defaultChecked={secondarySet.has(r.value)}
                        className="accent-berry"
                      />
                      <span>{r.label}</span>
                    </label>
                  ))}
              </div>
            </div>
          )}

          {isSystemAdmin && (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-[11px] font-semibold text-ink">Assignment Scope</span>
                <select
                  name="assignment_scope"
                  value={editScope}
                  onChange={(e) => setEditScope(e.target.value as "facility" | "multi_facility" | "lga_wide")}
                  className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
                >
                  <option value="facility">Single Healthcare Centre</option>
                  <option value="multi_facility">Multiple Healthcare Centres</option>
                  <option value="lga_wide">Local Government Area (All Centres)</option>
                </select>
              </label>

              {editScope === "lga_wide" ? (
                <label className="block">
                  <span className="block text-[11px] font-semibold text-ink">Assigned LGA</span>
                  <input
                    name="assigned_lga"
                    defaultValue={s.assigned_lga || "Okene"}
                    className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
                  />
                </label>
              ) : editScope === "facility" ? (
                <label className="block">
                  <span className="block text-[11px] font-semibold text-ink">Healthcare Centre</span>
                  <select
                    name="facility_id"
                    defaultValue={s.facility ?? ""}
                    className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
                  >
                    <option value="">Select Healthcare Centre...</option>
                    {facilities.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.name} ({f.ward})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <div className="sm:col-span-2">
                  <p className="text-[11px] font-semibold text-ink">Select Healthcare Centres</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {facilities.map((f) => (
                      <label
                        key={f.id}
                        className="inline-flex items-center gap-1.5 rounded-full border border-line bg-warm px-3 py-1 text-[11px]"
                      >
                        <input
                          type="checkbox"
                          name="facility_ids"
                          value={f.id}
                          defaultChecked={assignedFacIds.includes(f.id)}
                          className="accent-berry"
                        />
                        <span>
                          {f.name} ({f.ward})
                        </span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="block text-[11px] font-semibold text-ink">Reset Password (optional)</span>
              <input
                type="password"
                name="password"
                minLength={8}
                placeholder="Leave blank to keep current password"
                className="mt-1 h-9 w-full rounded-xl border border-line bg-warm px-3 text-xs"
              />
            </label>
            <label className="flex items-center gap-2 pt-5 text-xs font-semibold text-ink">
              <input
                type="checkbox"
                name="can_access_sensitive_clinical"
                defaultChecked={s.can_access_sensitive_clinical}
                className="size-4 accent-berry"
              />
              Allow confidential HIV/TB &amp; family planning records
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="submit"
              disabled={editPending}
              className="h-9 cursor-pointer rounded-full bg-berry px-5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-60"
            >
              {editPending ? "Saving Changes..." : "Save Staff Changes"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

export function StaffAccountsWorkspace({
  staff,
  facilities,
  currentUserId,
  isSystemAdmin,
  initialFilter = "active",
}: StaffAccountsWorkspaceProps) {
  const [filter, setFilter] = useState<"all" | "active" | "inactive">(initialFilter);
  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [facilityFilter, setFacilityFilter] = useState("");
  const [showCentres, setShowCentres] = useState(false);

  const [createPrimaryRole, setCreatePrimaryRole] = useState("clinician");
  const [createScope, setCreateScope] = useState<"facility" | "multi_facility" | "lga_wide">("facility");
  const [state, action, pending] = useActionState(createStaffAccountAction, { status: "idle" });

  const availableRoles = isSystemAdmin
    ? STAFF_ROLE_OPTIONS
    : STAFF_ROLE_OPTIONS.filter((r) => r.value !== "system_admin" && r.value !== "lga_supervisor");

  const filteredStaff = staff.filter((s) => {
    if (filter === "active" && !s.is_active) return false;
    if (filter === "inactive" && s.is_active) return false;
    if (roleFilter) {
      const roles = s.all_roles ?? [s.role];
      if (!roles.includes(roleFilter)) return false;
    }
    if (facilityFilter) {
      const facIds = s.assigned_facility_ids ?? (s.facility ? [s.facility] : []);
      if (!facIds.includes(facilityFilter) && s.assignment_scope !== "lga_wide") return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const full = `${s.first_name} ${s.last_name} ${s.email ?? ""} ${s.phone ?? ""}`.toLowerCase();
      if (!full.includes(q)) return false;
    }
    return true;
  });

  const activeCount = staff.filter((s) => s.is_active).length;

  return (
    <div data-tour="staff-accounts-workspace" className="space-y-6">
      <ActionToastFeedback state={state} successTitle="Staff Account Created" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => {
            setFilter("all");
            setShowCentres(false);
          }}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "all" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Total Staff Accounts</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{staff.length}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to view all staff →</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter("active");
            setShowCentres(false);
          }}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "active" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Active Staff Accounts</p>
          <p className="mt-2 text-3xl font-extrabold text-berry">{activeCount}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to filter active →</p>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilter("inactive");
            setShowCentres(false);
          }}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            filter === "inactive" ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Deactivated Accounts</p>
          <p className="mt-2 text-3xl font-extrabold text-muted">{staff.length - activeCount}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">Click to filter deactivated →</p>
        </button>

        <button
          type="button"
          onClick={() => setShowCentres((v) => !v)}
          className={`cursor-pointer rounded-3xl border bg-white p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
            showCentres ? "border-berry ring-1 ring-berry/25" : "border-line"
          }`}
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Participating Centres</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{facilities.length}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">
            {showCentres ? "Hide centre directory ↑" : "Click to view centres →"}
          </p>
        </button>
      </div>

      {showCentres && (
        <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Building2 className="size-5 text-berry" aria-hidden="true" />
              <h2 className="text-base font-bold text-ink">Participating Healthcare Centres ({facilities.length})</h2>
            </div>
            <Link href={routes.centres} className="text-xs font-bold text-berry hover:underline">
              Open Full Centres Page →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {facilities.map((f) => (
              <div key={f.id} className="rounded-2xl border border-line bg-warm/60 p-4 text-xs">
                <p className="font-bold text-ink">{f.name}</p>
                <p className="mt-1 text-muted">
                  Ward: {f.ward} · Tier: {f.facility_tier.replace(/_/g, " ")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setFacilityFilter(f.id);
                    setFilter("all");
                  }}
                  className="mt-2 text-[11px] font-bold text-berry hover:underline"
                >
                  Filter staff at this centre →
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <UserPlus className="size-5 text-berry" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Create New Staff Account</h2>
        </div>

        <form action={action} className="mt-4 space-y-4">
          {state.status !== "idle" && state.message && (
            <div
              role="status"
              className={`rounded-2xl border px-4 py-2.5 text-xs font-semibold ${
                state.status === "error"
                  ? "border-rose-200 bg-rose-50 text-rose-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
            >
              {state.message}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="staff-first" className="block text-xs font-semibold text-ink">
                First Name <span className="text-berry">*</span>
              </label>
              <input
                id="staff-first"
                name="first_name"
                required
                placeholder="e.g. Ibrahim"
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
            </div>

            <div>
              <label htmlFor="staff-last" className="block text-xs font-semibold text-ink">
                Last Name <span className="text-berry">*</span>
              </label>
              <input
                id="staff-last"
                name="last_name"
                required
                placeholder="e.g. Adavano"
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
            </div>

            <div>
              <label htmlFor="staff-email" className="block text-xs font-semibold text-ink">
                Email Address <span className="text-berry">*</span>
              </label>
              <input
                id="staff-email"
                type="email"
                name="email"
                required
                placeholder="doctor@okenehealth.ng"
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
            </div>

            <div>
              <label htmlFor="staff-phone" className="block text-xs font-semibold text-ink">
                Phone Number
              </label>
              <input
                id="staff-phone"
                name="phone"
                placeholder="+234803..."
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
            </div>

            <div>
              <label htmlFor="staff-role" className="block text-xs font-semibold text-ink">
                Primary Role <span className="text-berry">*</span>
              </label>
              <select
                id="staff-role"
                name="role"
                required
                value={createPrimaryRole}
                onChange={(e) => {
                  const val = e.target.value;
                  setCreatePrimaryRole(val);
                  if (val === "lga_supervisor" || val === "system_admin") {
                    setCreateScope("lga_wide");
                  }
                }}
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              >
                {availableRoles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="staff-ward" className="block text-xs font-semibold text-ink">
                Assigned Ward (optional)
              </label>
              <input
                id="staff-ward"
                name="assigned_ward"
                placeholder="e.g. Bariki, Agassa"
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
            </div>

            {isSystemAdmin && (
              <>
                <div>
                  <label htmlFor="staff-scope" className="block text-xs font-semibold text-ink">
                    Assignment Scope
                  </label>
                  <select
                    id="staff-scope"
                    name="assignment_scope"
                    value={createScope}
                    onChange={(e) =>
                      setCreateScope(e.target.value as "facility" | "multi_facility" | "lga_wide")
                    }
                    className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
                  >
                    <option value="facility">Single Healthcare Centre</option>
                    <option value="multi_facility">Multiple Healthcare Centres</option>
                    <option value="lga_wide">Local Government Area (All Centres)</option>
                  </select>
                </div>

                {createScope === "lga_wide" ? (
                  <div>
                    <label htmlFor="staff-lga" className="block text-xs font-semibold text-ink">
                      Assigned Local Government Area
                    </label>
                    <input
                      id="staff-lga"
                      name="assigned_lga"
                      defaultValue="Okene"
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    />
                  </div>
                ) : createScope === "facility" ? (
                  <div>
                    <label htmlFor="staff-facility" className="block text-xs font-semibold text-ink">
                      Assigned Healthcare Centre
                    </label>
                    <select
                      id="staff-facility"
                      name="facility_id"
                      defaultValue={facilities[0]?.id ?? ""}
                      className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
                    >
                      {facilities.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name} ({f.ward})
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="sm:col-span-2 lg:col-span-3">
                    <p className="text-xs font-semibold text-ink">Select Healthcare Centres</p>
                    <div className="mt-1.5 flex flex-wrap gap-2">
                      {facilities.map((f) => (
                        <label
                          key={f.id}
                          className="inline-flex items-center gap-1.5 rounded-full border border-line bg-soft/50 px-3 py-1.5 text-xs"
                        >
                          <input type="checkbox" name="facility_ids" value={f.id} className="accent-berry" />
                          <span>
                            {f.name} ({f.ward})
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}

            <div>
              <label htmlFor="staff-password" className="block text-xs font-semibold text-ink">
                Initial Password <span className="text-berry">*</span>
              </label>
              <input
                id="staff-password"
                type="password"
                name="password"
                required
                minLength={8}
                placeholder="Minimum 8 characters"
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              />
            </div>

            <label className="flex items-center gap-2 pt-6 text-xs font-semibold text-ink">
              <input type="checkbox" name="can_access_sensitive_clinical" className="size-4 accent-berry" />
              Allow confidential HIV/TB &amp; family planning records
            </label>
          </div>

          <div>
            <p className="text-xs font-semibold text-ink">Additional Secondary Roles (optional)</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {availableRoles
                .filter((r) => r.value !== createPrimaryRole)
                .map((r) => (
                  <label
                    key={r.value}
                    className="inline-flex items-center gap-1.5 rounded-full border border-line bg-warm px-3 py-1 text-xs font-medium"
                  >
                    <input type="checkbox" name="secondary_roles" value={r.value} className="accent-berry" />
                    <span>{r.label}</span>
                  </label>
                ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 cursor-pointer items-center rounded-full bg-berry px-5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
            >
              {pending ? "Creating Account..." : "Create Staff Account"}
            </button>
          </div>
        </form>
      </section>

      <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="size-5 text-berry" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">Staff Directory ({filteredStaff.length})</h2>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                { key: "active", label: "Active" },
                { key: "inactive", label: "Deactivated" },
                { key: "all", label: "All" },
              ] as const
            ).map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setFilter(t.key)}
                className={`h-8 cursor-pointer rounded-full px-3 text-xs font-semibold ${
                  filter === t.key ? "bg-berry text-white" : "bg-soft text-muted hover:text-berry"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search name, email, or phone..."
              className="h-10 w-full rounded-2xl border border-line bg-warm pl-9 pr-3 text-xs text-ink outline-none focus:border-berry"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
          >
            <option value="">All Roles</option>
            {STAFF_ROLE_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <select
            value={facilityFilter}
            onChange={(e) => setFacilityFilter(e.target.value)}
            className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
          >
            <option value="">All Healthcare Centres</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.ward})
              </option>
            ))}
          </select>
        </div>

        {filteredStaff.length === 0 ? (
          <p className="mt-6 text-center text-sm text-muted">No staff accounts match this filter.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {filteredStaff.map((s) => (
              <StaffRow
                key={s.id}
                s={s}
                facilities={facilities}
                availableRoles={availableRoles}
                currentUserId={currentUserId}
                isSystemAdmin={isSystemAdmin}
              />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
