"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { AlertTriangle, Baby, CheckCircle2, Ruler, Syringe } from "lucide-react";
import {
  administerVaccineAction,
  recordGrowthAction,
  registerChildAction,
  resolveDefaulterTaskAction,
  runDefaulterSweepAction,
  type ImmunisationActionState,
} from "@/lib/immunisation/actions";
import type {
  ChildProfileItem,
  ChildrenRegistryResponse,
  DefaultersResponse,
  DefaulterTaskItem,
  ImmunisationRecordItem,
} from "@/lib/immunisation/types";

function VaccineDoseRow({
  rec,
  canAdminister,
}: {
  rec: ImmunisationRecordItem;
  canAdminister: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<ImmunisationActionState, FormData>(administerVaccineAction, { status: "idle" });

  return (
    <div className="glass-panel rounded-xl p-3 text-xs">
      <ActionToastFeedback state={state} successTitle="Vaccine Recorded" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-bold text-ink">{rec.vaccine_name}</span>
          <span className="ml-2 text-muted">({rec.milestone_label})</span>
          <p className="text-[0.7rem] text-muted">
            Due: {rec.due_date}
            {rec.date_administered ? ` · Given: ${rec.date_administered} (Batch ${rec.batch_number_text})` : ""}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold uppercase ${
              rec.status === "administered"
                ? "bg-emerald-50 text-emerald-700"
                : rec.status === "overdue"
                  ? "bg-berry text-white"
                  : "bg-soft text-berry"
            }`}
          >
            {rec.status}
          </span>

          {canAdminister && rec.status !== "administered" && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="h-7 cursor-pointer rounded-full border border-line bg-warm px-3 font-semibold text-berry hover:bg-soft"
            >
              {open ? "Close" : "Administer"}
            </button>
          )}
        </div>
      </div>

      {state.message && <p className="mt-2 font-semibold text-berry">{state.message}</p>}

      {open && (
        <form action={action} className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
          <input type="hidden" name="record_id" value={rec.id} />
          <input
            name="batch_number_text"
            required
            placeholder="Vaccine batch # *"
            className="h-8 rounded-lg border border-line bg-warm px-2.5 text-xs"
          />
          <label className="inline-flex items-center gap-1 text-[0.7rem]">
            <input type="checkbox" name="aefi_observed" className="accent-berry" /> AEFI Observed
          </label>
          <button
            type="submit"
            disabled={pending}
            className="h-8 cursor-pointer rounded-full bg-berry px-3.5 font-semibold text-white"
          >
            {pending ? "Recording…" : "Confirm Dose"}
          </button>
        </form>
      )}
    </div>
  );
}

function DefaulterTaskCard({ task, canResolve }: { task: DefaulterTaskItem; canResolve: boolean }) {
  const [state, action, pending] = useActionState<ImmunisationActionState, FormData>(resolveDefaulterTaskAction, { status: "idle" });

  return (
    <div className="glass-panel rounded-2xl p-4 text-xs">
      <ActionToastFeedback state={state} successTitle="Defaulter Task Updated" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <span className="font-mono font-bold text-berry">{task.patient_number}</span>
          <span className="ml-2 font-bold text-ink">{task.patient_name}</span>
          <span className="ml-2 text-muted">· {task.patient_ward || "Okene"}</span>
        </div>
        <span className="rounded-full bg-white px-2.5 py-0.5 font-bold text-berry uppercase">
          {task.status.replace(/_/g, " ")}
        </span>
      </div>
      <p className="mt-1.5 text-ink/90">{task.reason}</p>
      <p className="mt-1 text-muted">
        Assigned CHW: <strong className="text-ink">{task.assigned_to_name}</strong> · Due: {task.due_date}
      </p>
      {task.outcome_notes && <p className="mt-1 font-medium text-emerald-700">Outcome: {task.outcome_notes}</p>}

      {state.message && <p className="mt-2 font-semibold text-berry">{state.message}</p>}

      {canResolve && task.status !== "completed" && (
        <form action={action} className="mt-3 flex flex-wrap items-center gap-2">
          <input type="hidden" name="task_id" value={task.id} />
          <select name="status" defaultValue="completed" className="h-8 rounded-lg border border-line bg-white px-2">
            <option value="in_progress">Contacted — Rescheduled</option>
            <option value="completed">Follow-Up Completed</option>
            <option value="unreachable">Relocated / Unreachable</option>
          </select>
          <input
            name="outcome_notes"
            required
            placeholder="Record caregiver follow-up outcome *"
            className="h-8 flex-1 rounded-lg border border-line bg-white px-2.5"
          />
          <button type="submit" disabled={pending} className="h-8 cursor-pointer rounded-full bg-berry px-3.5 font-semibold text-white">
            {pending ? "Saving…" : "Log Outcome"}
          </button>
        </form>
      )}
    </div>
  );
}

export function ChildHealthWorkspace({
  registry,
  defaulters,
  canWriteClinical,
  canSweepDefaulters,
  canResolveTasks,
  todayIso,
}: {
  registry: ChildrenRegistryResponse | null;
  defaulters: DefaultersResponse | null;
  canWriteClinical: boolean;
  canSweepDefaulters: boolean;
  canResolveTasks: boolean;
  todayIso: string;
}) {
  const [regState, regAction, regPending] = useActionState<ImmunisationActionState, FormData>(registerChildAction, { status: "idle" });
  const [growthState, growthAction, growthPending] = useActionState<ImmunisationActionState, FormData>(recordGrowthAction, { status: "idle" });
  const [sweepState, sweepAction, sweepPending] = useActionState<ImmunisationActionState, FormData>(runDefaulterSweepAction, { status: "idle" });

  if (registry?.deidentified_mode) {
    return (
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <p className="text-xs font-bold text-muted uppercase">Under-5 Registered Children</p>
          <p className="mt-2 text-3xl font-extrabold text-ink">{registry.under_five_count}</p>
        </div>
        <div className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <p className="text-xs font-bold text-muted uppercase">Administered Vaccine Doses</p>
          <p className="mt-2 text-3xl font-extrabold text-emerald-700">{registry.administered_doses_count ?? 0}</p>
        </div>
        <div className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <p className="text-xs font-bold text-muted uppercase">Overdue Defaulter Doses</p>
          <p className="mt-2 text-3xl font-extrabold text-berry">{registry.overdue_doses_count ?? 0}</p>
        </div>
      </section>
    );
  }

  const children: ChildProfileItem[] = registry?.results ?? [];
  const overdueVaccines = defaulters?.overdue_vaccines ?? [];
  const tasks = defaulters?.follow_up_tasks ?? [];

  return (
    <div className="space-y-6">
      <ActionToastFeedback state={regState} successTitle="Child Registered" />
      <ActionToastFeedback state={growthState} successTitle="Growth Recorded" />
      <ActionToastFeedback state={sweepState} successTitle="Defaulter Sweep Complete" />
      {/* Summary KPIs */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <a
          href="#children-registry"
          className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-bold text-muted uppercase">Under-5 Children Registered</p>
          <p className="mt-1.5 text-3xl font-extrabold text-ink">{children.length}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View child profiles ↓</p>
        </a>
        <a
          href="#defaulter-tracking"
          className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-bold text-muted uppercase">Overdue Immunisation Doses</p>
          <p className="mt-1.5 text-3xl font-extrabold text-berry">{overdueVaccines.length}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View overdue defaulters ↓</p>
        </a>
        <a
          href="#defaulter-tracking"
          className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-bold text-muted uppercase">CHW Defaulter Follow-Up Tasks</p>
          <p className="mt-1.5 text-3xl font-extrabold text-ink">{tasks.length}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View follow-up tasks ↓</p>
        </a>
      </section>

      {/* Register Child + Growth & MUAC Assessment */}
      {canWriteClinical && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
            <div className="flex items-center gap-2 text-base font-bold text-ink">
              <Baby className="size-5 text-berry" />
              <h2>Register Child &amp; Auto-Generate NPI Schedule</h2>
            </div>
            {regState.message && <p className="mt-3 rounded-xl bg-soft px-3 py-2 text-xs font-semibold text-berry">{regState.message}</p>}

            <form action={regAction} className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <input name="first_name" required placeholder="Child First Name *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="last_name" required placeholder="Child Surname *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input type="date" name="date_of_birth" max={todayIso} required className="h-10 rounded-xl border border-line bg-warm px-3" />
              <select name="sex" required defaultValue="female" className="h-10 rounded-xl border border-line bg-warm px-3">
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
              <input name="caregiver_name" required placeholder="Caregiver Full Name *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="caregiver_phone" required placeholder="Caregiver Phone (0803...) *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="ward" required placeholder="Okene Ward *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <label className="inline-flex items-center gap-2 px-2 font-semibold text-ink">
                <input type="checkbox" name="sms_consent" defaultChecked className="size-4 accent-berry" /> SMS Vaccine Reminders
              </label>
              <button type="submit" disabled={regPending} className="h-10 cursor-pointer rounded-full bg-berry px-5 font-semibold text-white sm:col-span-2">
                {regPending ? "Generating NPI Schedule…" : "Register Child & Schedule Vaccines"}
              </button>
            </form>
          </section>

          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
            <div className="flex items-center gap-2 text-base font-bold text-ink">
              <Ruler className="size-5 text-berry" />
              <h2>Growth &amp; MUAC Nutrition Screening</h2>
            </div>
            {growthState.message && <p className="mt-3 rounded-xl bg-soft px-3 py-2 text-xs font-semibold text-berry">{growthState.message}</p>}

            <form action={growthAction} className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <select name="patient_id" required defaultValue="" className="h-10 rounded-xl border border-line bg-warm px-3 sm:col-span-2">
                <option value="" disabled>
                  Select registered child *
                </option>
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.patient_number} · {c.full_name}
                  </option>
                ))}
              </select>
              <input name="weight_kg" type="number" step="0.01" required placeholder="Weight (kg) *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="height_cm" type="number" step="0.1" placeholder="Height/Length (cm)" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="muac_cm" type="number" step="0.1" placeholder="MUAC (cm — e.g. 12.8)" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <select name="feeding_practice" defaultValue="exclusive_breastfeeding" className="h-10 rounded-xl border border-line bg-warm px-3">
                <option value="exclusive_breastfeeding">Exclusive Breastfeeding</option>
                <option value="mixed">Mixed Feeding</option>
                <option value="complementary">Complementary Foods</option>
              </select>
              <button type="submit" disabled={growthPending} className="h-10 cursor-pointer rounded-full bg-berry px-5 font-semibold text-white sm:col-span-2">
                {growthPending ? "Classifying Nutrition…" : "Record Growth & MUAC"}
              </button>
            </form>
          </section>
        </div>
      )}

      {/* Immunisation Defaulter Tracking & CHW Follow-Up Loop */}
      <section id="defaulter-tracking" className="rounded-3xl border border-line bg-white p-6 shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="size-5 text-berry" />
            <div>
              <h2 className="text-lg font-bold text-ink">Immunisation Defaulter Tracking &amp; CHW Follow-Up</h2>
              <p className="text-xs text-muted">
                Identifies missed NPI vaccinations, queues caregiver SMS reminders, and dispatches ward CHW outreach tasks.
              </p>
            </div>
          </div>

          {canSweepDefaulters && (
            <form action={sweepAction}>
              <button
                type="submit"
                disabled={sweepPending}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-accent px-4 text-xs font-semibold text-white hover:bg-berry"
              >
                <CheckCircle2 className="size-4" />
                {sweepPending ? "Scanning Schedule…" : "Run Defaulter Tracking Sweep"}
              </button>
            </form>
          )}
        </div>

        {sweepState.message && (
          <p className="mt-4 rounded-xl bg-soft px-4 py-2.5 text-xs font-semibold text-berry">{sweepState.message}</p>
        )}

        <div className="mt-5 space-y-3">
          {tasks.length === 0 ? (
            <p className="rounded-2xl bg-warm p-5 text-center text-xs text-muted">
              No open immunisation defaulter tasks. Run the sweep above to detect overdue doses.
            </p>
          ) : (
            tasks.map((t) => <DefaulterTaskCard key={t.id} task={t} canResolve={canResolveTasks} />)
          )}
        </div>
      </section>

      {/* Child NPI Vaccination Cards */}
      {children.length > 0 && (
        <section id="children-registry" className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <Syringe className="size-5 text-berry" />
            <h2 className="text-lg font-bold text-ink">Under-5 Child Profiles &amp; NPI Vaccination Cards</h2>
          </div>

          <div className="mt-4 space-y-5">
            {children.map((child) => (
              <article key={child.id} className="rounded-2xl border border-line bg-warm p-5">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link href={`/patients/${child.id}`} className="text-base font-bold text-ink hover:text-berry">
                      {child.full_name} ({child.patient_number})
                    </Link>
                    <p className="text-xs text-muted">
                      DOB: {child.date_of_birth} · {child.ward} · Caregiver: {child.caregiver_name || "—"} (
                      {child.caregiver_phone || "No phone"})
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-berry capitalize">
                    Nutrition: {child.latest_nutrition_status.replace(/_/g, " ")}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                  {child.immunisations.map((rec) => (
                    <VaccineDoseRow key={rec.id} rec={rec} canAdminister={canWriteClinical} />
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
