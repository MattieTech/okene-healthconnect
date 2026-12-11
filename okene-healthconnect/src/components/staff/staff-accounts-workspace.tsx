"use client";

import { useActionState, useState } from "react";
import { CheckCircle2, ShieldAlert, UserPlus, Users } from "lucide-react";
import type { FacilitySummary } from "@/lib/appointments/types";
import {
  createStaffAccountAction,
  INITIAL_STAFF_STATE,
  toggleStaffActiveAction,
} from "@/lib/staff_accounts/actions";
import type { StaffAccountItem } from "@/lib/staff_accounts/types";

type StaffAccountsWorkspaceProps = {
  staff: StaffAccountItem[];
  facilities: FacilitySummary[];
  currentUserId: string;
  isSystemAdmin: boolean;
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

export function StaffAccountsWorkspace({
  staff,
  facilities,
  currentUserId,
  isSystemAdmin,
}: StaffAccountsWorkspaceProps) {
  const [filter, setFilter] = useState<"all" | "active" | "inactive">("active");
  const [state, action, pending] = useActionState(createStaffAccountAction, INITIAL_STAFF_STATE);

  const availableRoles = isSystemAdmin
    ? STAFF_ROLE_OPTIONS
    : STAFF_ROLE_OPTIONS.filter((r) => r.value !== "system_admin" && r.value !== "lga_supervisor");

  const filteredStaff = staff.filter((s) => {
    if (filter === "active") return s.is_active;
    if (filter === "inactive") return !s.is_active;
    return true;
  });

  const activeCount = staff.filter((s) => s.is_active).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Active Staff Accounts</p>
          <p className="mt-2 text-3xl font-extrabold text-berry">{activeCount}</p>
        </div>
        <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Deactivated Accounts</p>
          <p className="mt-2 text-3xl font-extrabold text-muted">{staff.length - activeCount}</p>
        </div>
        <div className="rounded-3xl border border-line bg-white p-5 shadow-xs">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Participating Centres</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{facilities.length}</p>
        </div>
      </div>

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
                Staff Role <span className="text-berry">*</span>
              </label>
              <select
                id="staff-role"
                name="role"
                required
                defaultValue="clinician"
                className="mt-1.5 h-10 w-full rounded-2xl border border-line bg-soft/50 px-3 text-xs text-ink"
              >
                {availableRoles.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            {isSystemAdmin && (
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
                  <option value="">All Okene LGA (Supervisor / Admin)</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.ward})
                    </option>
                  ))}
                </select>
              </div>
            )}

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

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={pending}
              className="inline-flex h-10 items-center rounded-full bg-berry px-5 text-xs font-bold text-white transition-opacity hover:opacity-90 disabled:opacity-60"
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

          <div className="flex gap-1.5">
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
                className={`h-8 rounded-full px-3 text-xs font-semibold ${
                  filter === t.key ? "bg-berry text-white" : "bg-soft text-muted hover:text-berry"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {filteredStaff.length === 0 ? (
          <p className="mt-6 text-center text-sm text-muted">No staff accounts match this filter.</p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {filteredStaff.map((s) => (
              <div
                key={s.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-warm/60 p-4 text-xs"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-ink">
                      {s.first_name} {s.last_name}
                    </span>
                    <span className="rounded-full bg-blush px-2.5 py-0.5 text-[11px] font-bold text-berry">
                      {s.role_label}
                    </span>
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
                    {s.email || "—"} {s.phone ? `· ${s.phone}` : ""} ·{" "}
                    {s.facility_name ?? "All Okene LGA Facilities"}
                  </p>
                </div>

                {s.id !== currentUserId && (
                  <form action={toggleStaffActiveAction}>
                    <input type="hidden" name="staff_id" value={s.id} />
                    <button
                      type="submit"
                      className={`h-8 rounded-full border px-3 text-xs font-semibold ${
                        s.is_active
                          ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                      }`}
                    >
                      {s.is_active ? "Deactivate" : "Reactivate"}
                    </button>
                  </form>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
