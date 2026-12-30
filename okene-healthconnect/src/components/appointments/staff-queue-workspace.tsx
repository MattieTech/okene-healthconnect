"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Play,
  RefreshCw,
  Stethoscope,
  Tv,
  UserCheck,
  XCircle,
} from "lucide-react";
import {
  bookAppointmentAction,
  cancelAppointmentAction,
  checkInAppointmentAction,
  completeConsultationAction,
  processMissedAppointmentsAction,
  rescheduleAppointmentAction,
  startConsultationAction,
  triageAppointmentAction,
  type AppointmentActionState,
} from "@/lib/appointments/actions";
import type {
  AppointmentItem,
  QueueStats,
  ServiceCatalogueItem,
  StaffQueueBoardResponse,
} from "@/lib/appointments/types";
import type { PatientListItem } from "@/lib/patients/types";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { AppointmentVoiceAttachment } from "@/components/appointments/appointment-voice-attachment";

const PRIORITY_BADGE_STYLES: Record<string, string> = {
  emergency: "bg-berry text-white",
  vulnerable: "bg-blush text-berry",
  scheduled: "bg-soft text-berry border border-line",
  walk_in: "bg-warm text-muted border border-line",
};

function AppointmentRowActions({
  apt,
  isClinical,
  todayIso,
}: {
  apt: AppointmentItem;
  isClinical: boolean;
  todayIso: string;
}) {
  const [mode, setMode] = useState<"none" | "triage" | "reschedule" | "cancel">("none");
  const [triageState, triageAction, triagePending] = useActionState<AppointmentActionState, FormData>(triageAppointmentAction, { status: "idle" });
  const [reschedState, reschedAction, reschedPending] = useActionState<AppointmentActionState, FormData>(rescheduleAppointmentAction, { status: "idle" });
  const [cancelState, cancelAction, cancelPending] = useActionState<AppointmentActionState, FormData>(cancelAppointmentAction, { status: "idle" });

  return (
    <div className="space-y-2">
      <ActionToastFeedback state={triageState} successTitle="Triage Updated" />
      <ActionToastFeedback state={reschedState} successTitle="Appointment Rescheduled" />
      <ActionToastFeedback state={cancelState} successTitle="Appointment Cancelled" />
      <div className="flex flex-wrap items-center gap-2">
        {(apt.status === "scheduled" || apt.status === "missed") && (
          <form action={checkInAppointmentAction}>
            <input type="hidden" name="appointment_id" value={apt.id} />
            <button
              type="submit"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-accent px-3 text-xs font-semibold text-white hover:bg-berry"
            >
              <UserCheck className="size-3.5" /> Check In
            </button>
          </form>
        )}

        {isClinical && ["scheduled", "checked_in", "triaged"].includes(apt.status) && (
          <>
            <button
              type="button"
              onClick={() => setMode((m) => (m === "triage" ? "none" : "triage"))}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-warm px-3 text-xs font-semibold text-berry hover:bg-soft"
            >
              <AlertTriangle className="size-3.5" /> Triage Priority
            </button>

            <form action={startConsultationAction}>
              <input type="hidden" name="appointment_id" value={apt.id} />
              <button
                type="submit"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-berry px-3 text-xs font-semibold text-white hover:bg-berry-dark"
              >
                <Play className="size-3.5" /> Start Consult
              </button>
            </form>
          </>
        )}

        {isClinical && apt.status === "in_consultation" && (
          <form action={completeConsultationAction}>
            <input type="hidden" name="appointment_id" value={apt.id} />
            <button
              type="submit"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="size-3.5" /> Complete Visit
            </button>
          </form>
        )}

        {["scheduled", "checked_in", "triaged", "missed"].includes(apt.status) && (
          <>
            <button
              type="button"
              onClick={() => setMode((m) => (m === "reschedule" ? "none" : "reschedule"))}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-medium text-ink hover:bg-soft"
            >
              <RefreshCw className="size-3" /> Reschedule
            </button>
            <button
              type="button"
              onClick={() => setMode((m) => (m === "cancel" ? "none" : "cancel"))}
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-medium text-muted hover:text-berry"
            >
              <XCircle className="size-3" /> Cancel
            </button>
          </>
        )}
      </div>

      {mode === "triage" && (
        <form action={triageAction} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-warm p-3 text-xs">
          <input type="hidden" name="appointment_id" value={apt.id} />
          <select name="priority_tier" defaultValue={apt.priority_tier} className="h-9 rounded-lg border border-line bg-white px-2.5">
            <option value="emergency">Emergency Triage (Top Priority)</option>
            <option value="vulnerable">Vulnerable / High-Risk (ANC / Infant / Elderly)</option>
            <option value="scheduled">Scheduled Appointment</option>
            <option value="walk_in">Routine Walk-In</option>
          </select>
          <input
            name="reason_note"
            placeholder="Clinical triage note (optional)"
            className="h-9 flex-1 rounded-lg border border-line bg-white px-2.5"
          />
          <button
            type="submit"
            disabled={triagePending}
            className="h-9 cursor-pointer rounded-lg bg-berry px-3 font-semibold text-white"
          >
            {triagePending ? "Updating…" : "Apply Triage"}
          </button>
          {triageState.message && <span className="w-full font-semibold text-berry">{triageState.message}</span>}
        </form>
      )}

      {mode === "reschedule" && (
        <form action={reschedAction} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-warm p-3 text-xs">
          <input type="hidden" name="appointment_id" value={apt.id} />
          <input
            type="date"
            name="scheduled_date"
            min={todayIso}
            required
            className="h-9 rounded-lg border border-line bg-white px-2.5"
          />
          <input type="time" name="scheduled_time" className="h-9 rounded-lg border border-line bg-white px-2.5" />
          <button
            type="submit"
            disabled={reschedPending}
            className="h-9 cursor-pointer rounded-lg bg-berry px-3 font-semibold text-white"
          >
            {reschedPending ? "Saving…" : "Confirm Reschedule"}
          </button>
          {reschedState.message && <span className="w-full font-semibold text-berry">{reschedState.message}</span>}
        </form>
      )}

      {mode === "cancel" && (
        <form action={cancelAction} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-warm p-3 text-xs">
          <input type="hidden" name="appointment_id" value={apt.id} />
          <input
            name="cancellation_reason"
            required
            placeholder="Cancellation reason *"
            className="h-9 flex-1 rounded-lg border border-line bg-white px-2.5"
          />
          <button
            type="submit"
            disabled={cancelPending}
            className="h-9 cursor-pointer rounded-lg bg-berry px-3 font-semibold text-white"
          >
            {cancelPending ? "Cancelling…" : "Confirm Cancel"}
          </button>
          {cancelState.message && <span className="w-full font-semibold text-berry">{cancelState.message}</span>}
        </form>
      )}
    </div>
  );
}

export function StaffQueueWorkspace({
  board,
  appointments,
  services,
  patients,
  isClinical,
  todayIso,
  selectedDate,
  activeStatus = "",
}: {
  board: StaffQueueBoardResponse | null;
  appointments: AppointmentItem[];
  services: ServiceCatalogueItem[];
  patients: PatientListItem[];
  isClinical: boolean;
  todayIso: string;
  selectedDate: string;
  activeStatus?: string;
}) {
  const [showBooking, setShowBooking] = useState(false);
  const [bookState, bookAction, bookPending] = useActionState<AppointmentActionState, FormData>(bookAppointmentAction, { status: "idle" });
  const [sweepState, sweepAction, sweepPending] = useActionState<AppointmentActionState, FormData>(processMissedAppointmentsAction, { status: "idle" });

  const stats: QueueStats | null = board?.stats ?? null;
  const nowServing = board?.now_serving ?? [];
  const waitingQueue = board?.waiting_queue ?? [];
  const otherAppointments = appointments.filter(
    (a) => !["checked_in", "triaged", "in_consultation"].includes(a.status),
  );

  return (
    <div className="space-y-6">
      <ActionToastFeedback state={bookState} successTitle="Appointment Created" />
      <ActionToastFeedback state={sweepState} successTitle="Queue Sweep Complete" />
      {/* Live Queue Operational KPIs */}
      {stats && (
        <section className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          <Link
            href={`/appointments?date=${encodeURIComponent(selectedDate)}&status=checked_in`}
            className={`rounded-2xl border bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
              activeStatus === "checked_in" ? "border-berry ring-1 ring-berry/25" : "border-line"
            }`}
          >
            <p className="text-[0.7rem] font-bold text-muted uppercase">Waiting Queue</p>
            <p className="mt-1.5 text-2xl font-extrabold text-berry">{stats.waiting}</p>
            <p className="text-[0.7rem] text-muted">Checked-in &amp; triaged →</p>
          </Link>
          <Link
            href={`/appointments?date=${encodeURIComponent(selectedDate)}&status=in_consultation`}
            className={`rounded-2xl border bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
              activeStatus === "in_consultation" ? "border-berry ring-1 ring-berry/25" : "border-line"
            }`}
          >
            <p className="text-[0.7rem] font-bold text-muted uppercase">In Consultation</p>
            <p className="mt-1.5 text-2xl font-extrabold text-ink">{stats.in_consultation}</p>
            <p className="text-[0.7rem] text-muted">Active with clinician →</p>
          </Link>
          <Link
            href={`/appointments?date=${encodeURIComponent(selectedDate)}&status=scheduled`}
            className={`rounded-2xl border bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
              activeStatus === "scheduled" ? "border-berry ring-1 ring-berry/25" : "border-line"
            }`}
          >
            <p className="text-[0.7rem] font-bold text-muted uppercase">Expected</p>
            <p className="mt-1.5 text-2xl font-extrabold text-ink">{stats.expected_arrivals}</p>
            <p className="text-[0.7rem] text-muted">Awaiting arrival →</p>
          </Link>
          <Link
            href={`/appointments?date=${encodeURIComponent(selectedDate)}&status=completed`}
            className={`rounded-2xl border bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
              activeStatus === "completed" ? "border-berry ring-1 ring-berry/25" : "border-line"
            }`}
          >
            <p className="text-[0.7rem] font-bold text-muted uppercase">Completed</p>
            <p className="mt-1.5 text-2xl font-extrabold text-emerald-700">{stats.completed}</p>
            <p className="text-[0.7rem] text-muted">Visits finished →</p>
          </Link>
          <div className="rounded-2xl border border-line bg-white p-4 shadow-soft">
            <p className="text-[0.7rem] font-bold text-muted uppercase">Mean Wait Time</p>
            <p className="mt-1.5 text-2xl font-extrabold text-ink">
              {stats.average_wait_minutes !== null ? `${stats.average_wait_minutes}m` : "—"}
            </p>
            <p className="text-[0.7rem] text-muted">Check-in → consult</p>
          </div>
          <Link
            href={`/appointments?date=${encodeURIComponent(selectedDate)}&status=missed`}
            className={`rounded-2xl border bg-white p-4 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40 ${
              activeStatus === "missed" ? "border-berry ring-1 ring-berry/25" : "border-line"
            }`}
          >
            <p className="text-[0.7rem] font-bold text-muted uppercase">Missed</p>
            <p className="mt-1.5 text-2xl font-extrabold text-berry">{stats.missed}</p>
            <p className="text-[0.7rem] text-muted">Follow-up required →</p>
          </Link>
        </section>
      )}
      {activeStatus && (
        <div className="flex items-center justify-between rounded-2xl border border-berry/25 bg-blush/50 px-4 py-2 text-xs">
          <span className="font-semibold text-berry">
            Filtered by status: <span className="uppercase">{activeStatus.replace(/_/g, " ")}</span>
          </span>
          <Link
            href={`/appointments?date=${encodeURIComponent(selectedDate)}`}
            className="font-bold text-berry underline hover:no-underline"
          >
            Show All Appointments
          </Link>
        </div>
      )}

      {/* Action Bar: Staff Booking + Missed-Visit Sweep + Public Waiting Screen Link */}
      <section className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowBooking((v) => !v)}
              className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-accent px-4 text-xs font-semibold text-white shadow-soft hover:bg-berry sm:text-sm"
            >
              <CalendarPlus className="size-4" />
              {showBooking ? "Hide Booking Form" : "Book Appointment / Walk-In Check-In"}
              {showBooking ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
            </button>

            <form action={sweepAction}>
              <button
                type="submit"
                disabled={sweepPending}
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-4 text-xs font-semibold text-ink hover:border-accent/40 hover:bg-soft hover:text-berry"
              >
                <Clock className="size-4 text-accent" />
                {sweepPending ? "Sweeping Overdue…" : "Sweep Past Missed Appointments"}
              </button>
            </form>
          </div>

          <Link
            href={board?.facility ? `/waiting-room?facility=${board.facility.id}` : "/waiting-room"}
            target="_blank"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-soft px-4 text-xs font-bold text-berry hover:bg-blush"
          >
            <Tv className="size-4" aria-hidden="true" />
            Open Public Waiting-Room Display
          </Link>
        </div>

        {(bookState.message || sweepState.message) && (
          <p
            role="status"
            className="mt-4 rounded-2xl border border-line bg-soft px-4 py-2.5 text-xs font-semibold text-berry"
          >
            {bookState.message || sweepState.message}
          </p>
        )}

        {showBooking && (
          <form action={bookAction} className="mt-6 grid grid-cols-1 gap-4 border-t border-line pt-6 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-ink">Registered Patient *</label>
              <select
                name="patient_id"
                required
                defaultValue=""
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
              >
                <option value="" disabled>
                  Select patient (OKN-PHC ID)
                </option>
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.patient_number} · {p.full_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">Service Category *</label>
              <select
                name="service_id"
                required
                defaultValue=""
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
              >
                <option value="" disabled>
                  Select PHC service
                </option>
                {services.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} [{s.queue_prefix}]
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">Priority Tier</label>
              <select
                name="priority_tier"
                defaultValue="scheduled"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
              >
                <option value="scheduled">Scheduled Appointment</option>
                <option value="walk_in">Routine Walk-In</option>
                <option value="vulnerable">Vulnerable / High-Risk Priority</option>
                {isClinical && <option value="emergency">Emergency Triage</option>}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">Date *</label>
              <input
                type="date"
                name="scheduled_date"
                min={todayIso}
                defaultValue={selectedDate}
                required
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">Preferred Time</label>
              <input
                type="time"
                name="scheduled_time"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">Visit Reason / Notes</label>
              <input
                name="reason"
                placeholder="e.g. ANC blood pressure review"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 sm:col-span-3">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-ink">
                <input type="checkbox" name="immediate_checkin" defaultChecked className="size-4 accent-berry" />
                <span>Patient is already at the PHC — check in immediately &amp; generate queue number</span>
              </label>

              <button
                type="submit"
                disabled={bookPending}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-berry px-6 text-sm font-semibold text-white hover:bg-berry-dark disabled:opacity-60"
              >
                <CalendarPlus className="size-4" />
                {bookPending ? "Generating Token…" : "Confirm Booking"}
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Now Serving & Priority Waiting Queue */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Now Serving */}
        <section className="rounded-3xl border border-berry/25 bg-soft p-6 shadow-soft lg:col-span-4">
          <div className="flex items-center gap-2 text-base font-extrabold text-berry">
            <Stethoscope className="size-5" aria-hidden="true" />
            <h2>Now In Consultation ({nowServing.length})</h2>
          </div>

          {nowServing.length === 0 ? (
            <p className="mt-4 rounded-2xl border border-line bg-white p-4 text-xs text-muted">
              No consultation currently marked active. Click <strong>Start Consult</strong> on the next waiting patient.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {nowServing.map((apt) => (
                <div key={apt.id} className="space-y-3 rounded-2xl border border-line bg-white p-4">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-lg font-extrabold text-berry">{apt.queue_token}</span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[0.7rem] font-bold text-emerald-700">
                      Wait: {apt.waiting_minutes ?? 0}m
                    </span>
                  </div>
                  <div>
                    <Link href={`/patients/${apt.patient}`} className="text-sm font-bold text-ink hover:text-berry hover:underline">
                      {apt.patient_name}
                    </Link>
                    <p className="text-xs text-muted">
                      {apt.patient_number} · {apt.service_name}
                    </p>
                  </div>
                  <AppointmentVoiceAttachment apt={apt} />
                  <AppointmentRowActions apt={apt} isClinical={isClinical} todayIso={todayIso} />
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Triage-Prioritised Waiting Queue */}
        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-bold text-ink">
                Live Waiting Queue ({waitingQueue.length})
              </h2>
              <p className="text-xs text-muted">
                Ordered by clinical protocol: Emergency → Vulnerable/High-Risk → Scheduled → Walk-In.
              </p>
            </div>
          </div>

          {waitingQueue.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-line bg-warm p-6 text-center text-xs text-muted">
              No patients are currently waiting in the queue for {selectedDate}.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {waitingQueue.map((apt) => (
                <article
                  key={apt.id}
                  className="space-y-3 rounded-2xl border border-line bg-warm p-4 transition-colors hover:border-accent/35"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white font-mono text-sm font-extrabold text-berry shadow-soft">
                        #{apt.queue_position ?? "—"}
                      </span>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-extrabold text-berry">{apt.queue_token}</span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold uppercase ${
                              PRIORITY_BADGE_STYLES[apt.priority_tier] ?? "bg-white text-ink"
                            }`}
                          >
                            {apt.priority_label}
                          </span>
                          <span className="rounded-full bg-white px-2.5 py-0.5 text-[0.68rem] font-semibold text-ink capitalize">
                            {apt.status.replace(/_/g, " ")}
                          </span>
                        </div>
                        <Link
                          href={`/patients/${apt.patient}`}
                          className="mt-1 inline-block text-sm font-bold text-ink hover:text-berry hover:underline"
                        >
                          {apt.patient_name}
                        </Link>
                        <p className="text-xs text-muted">
                          {apt.patient_number} · {apt.service_name}
                          {apt.reason ? ` · ${apt.reason}` : ""}
                        </p>
                      </div>
                    </div>

                    {apt.current_wait_minutes !== null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-semibold text-ink">
                        <Clock className="size-3.5 text-accent" />
                        Waiting {apt.current_wait_minutes}m
                      </span>
                    )}
                  </div>

                  <AppointmentVoiceAttachment apt={apt} />
                  <AppointmentRowActions apt={apt} isClinical={isClinical} todayIso={todayIso} />
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Scheduled / Completed / Missed Appointments Register */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
        <h2 className="text-lg font-bold text-ink">
          Scheduled, Completed &amp; Missed Appointments ({otherAppointments.length})
        </h2>

        {otherAppointments.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No additional bookings for {selectedDate}.</p>
        ) : (
          <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {otherAppointments.map((apt) => (
              <div key={apt.id} className="space-y-3 bg-white p-4 sm:flex sm:items-start sm:justify-between sm:gap-5 sm:space-y-0">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-berry">
                      {apt.queue_token || apt.scheduled_time || "UNASSIGNED"}
                    </span>
                    <span className="rounded-full bg-soft px-2.5 py-0.5 text-[0.68rem] font-bold text-berry capitalize">
                      {apt.status.replace(/_/g, " ")}
                    </span>
                    <span className="text-xs text-muted">{apt.service_name}</span>
                  </div>
                  <Link href={`/patients/${apt.patient}`} className="mt-1 inline-block text-sm font-bold text-ink hover:text-berry">
                    {apt.patient_name}
                  </Link>
                  <p className="text-xs text-muted">
                    {apt.patient_number} · {apt.scheduled_date}
                    {apt.waiting_minutes !== null ? ` · Wait: ${apt.waiting_minutes}m` : ""}
                    {apt.consultation_minutes !== null ? ` · Consult: ${apt.consultation_minutes}m` : ""}
                  </p>
                  <AppointmentVoiceAttachment apt={apt} />
                </div>

                <AppointmentRowActions apt={apt} isClinical={isClinical} todayIso={todayIso} />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
