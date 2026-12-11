"use client";

import { useActionState, useState } from "react";
import { CalendarPlus, Clock, RefreshCw, XCircle } from "lucide-react";
import {
  bookAppointmentAction,
  cancelAppointmentAction,
  INITIAL_APPOINTMENT_ACTION_STATE,
  rescheduleAppointmentAction,
  type AppointmentActionState,
} from "@/lib/appointments/actions";
import type { AppointmentItem, FacilitySummary, ServiceCatalogueItem } from "@/lib/appointments/types";
import type { PatientEhrRecord } from "@/lib/patients/types";

function PatientAppointmentActions({ apt, todayIso }: { apt: AppointmentItem; todayIso: string }) {
  const [mode, setMode] = useState<"none" | "reschedule" | "cancel">("none");
  const [reschedState, reschedAction, reschedPending] = useActionState<AppointmentActionState, FormData>(
    rescheduleAppointmentAction,
    INITIAL_APPOINTMENT_ACTION_STATE,
  );
  const [cancelState, cancelAction, cancelPending] = useActionState<AppointmentActionState, FormData>(
    cancelAppointmentAction,
    INITIAL_APPOINTMENT_ACTION_STATE,
  );

  if (!["scheduled", "missed"].includes(apt.status)) return null;

  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode((m) => (m === "reschedule" ? "none" : "reschedule"))}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-semibold text-berry hover:bg-soft"
        >
          <RefreshCw className="size-3" /> Reschedule
        </button>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "cancel" ? "none" : "cancel"))}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-medium text-muted hover:text-berry"
        >
          <XCircle className="size-3" /> Cancel Visit
        </button>
      </div>

      {mode === "reschedule" && (
        <form action={reschedAction} className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-xs">
          <input type="hidden" name="appointment_id" value={apt.id} />
          <input type="date" name="scheduled_date" min={todayIso} required className="h-9 rounded-lg border border-line px-2.5" />
          <input type="time" name="scheduled_time" className="h-9 rounded-lg border border-line px-2.5" />
          <button type="submit" disabled={reschedPending} className="h-9 cursor-pointer rounded-lg bg-berry px-3 font-semibold text-white">
            {reschedPending ? "Saving…" : "Save New Date"}
          </button>
          {reschedState.message && <span className="w-full font-semibold text-berry">{reschedState.message}</span>}
        </form>
      )}

      {mode === "cancel" && (
        <form action={cancelAction} className="flex flex-wrap items-center gap-2 rounded-xl bg-white p-3 text-xs">
          <input type="hidden" name="appointment_id" value={apt.id} />
          <input
            name="cancellation_reason"
            required
            placeholder="Reason for cancellation *"
            className="h-9 flex-1 rounded-lg border border-line px-2.5"
          />
          <button type="submit" disabled={cancelPending} className="h-9 cursor-pointer rounded-lg bg-berry px-3 font-semibold text-white">
            {cancelPending ? "Cancelling…" : "Confirm"}
          </button>
          {cancelState.message && <span className="w-full font-semibold text-berry">{cancelState.message}</span>}
        </form>
      )}
    </div>
  );
}

export function PatientAppointmentsView({
  appointments,
  facilities,
  services,
  profiles,
  todayIso,
}: {
  appointments: AppointmentItem[];
  facilities: FacilitySummary[];
  services: ServiceCatalogueItem[];
  profiles: PatientEhrRecord[];
  todayIso: string;
}) {
  const [bookState, bookAction, bookPending] = useActionState<AppointmentActionState, FormData>(
    bookAppointmentAction,
    INITIAL_APPOINTMENT_ACTION_STATE,
  );

  return (
    <div className="space-y-6">
      {/* Book Appointment Form */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7">
        <div className="flex items-center gap-2.5">
          <CalendarPlus className="size-5 text-berry" aria-hidden="true" />
          <h2 className="text-lg font-bold text-ink">Book an Appointment at a Participating Okene PHC</h2>
        </div>

        {bookState.message && (
          <p
            role="status"
            className={`mt-4 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              bookState.status === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-accent/40 bg-soft text-berry"
            }`}
          >
            {bookState.message}
          </p>
        )}

        <form action={bookAction} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {profiles.length > 0 && (
            <div>
              <label className="block text-xs font-semibold text-ink">Who is this visit for? *</label>
              <select
                name="patient_id"
                defaultValue={profiles[0].id}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
              >
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name} ({p.patient_number})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-ink">Primary Healthcare Centre *</label>
            <select
              name="facility_id"
              required
              defaultValue={profiles[0]?.primary_facility.id ?? ""}
              className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.ward})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Healthcare Service *</label>
            <select
              name="service_id"
              required
              defaultValue=""
              className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
            >
              <option value="" disabled>
                Select service category
              </option>
              {services.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-ink">Appointment Date *</label>
            <input
              type="date"
              name="scheduled_date"
              min={todayIso}
              defaultValue={todayIso}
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
            <label className="block text-xs font-semibold text-ink">Symptoms / Visit Notes</label>
            <input
              name="reason"
              placeholder="Brief reason for visit (optional)"
              className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
            />
          </div>

          <div className="flex justify-end sm:col-span-2 lg:col-span-3">
            <button
              type="submit"
              disabled={bookPending}
              className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-berry px-6 text-sm font-semibold text-white shadow-soft hover:bg-berry-dark disabled:opacity-60"
            >
              <CalendarPlus className="size-4" />
              {bookPending ? "Booking Appointment…" : "Confirm Appointment"}
            </button>
          </div>
        </form>
      </section>

      {/* Patient Appointments & Live Queue Position */}
      <section className="rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7">
        <h2 className="text-lg font-bold text-ink">Your Appointments &amp; Live Queue Status ({appointments.length})</h2>

        {appointments.length === 0 ? (
          <p className="mt-3 text-sm text-muted">You have no appointments booked yet.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {appointments.map((apt) => (
              <article key={apt.id} className="rounded-2xl border border-line bg-warm p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-blush px-2.5 py-0.5 text-[0.7rem] font-bold text-berry capitalize">
                        {apt.status.replace(/_/g, " ")}
                      </span>
                      <span className="text-xs font-semibold text-ink">{apt.patient_name}</span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-ink">{apt.service_name}</h3>
                    <p className="mt-0.5 text-xs text-muted">
                      {apt.facility_name} · {apt.scheduled_date}
                      {apt.scheduled_time ? ` at ${apt.scheduled_time}` : ""}
                    </p>
                  </div>

                  <div className="text-right">
                    {apt.queue_token && (
                      <span className="block font-mono text-base font-extrabold text-berry">{apt.queue_token}</span>
                    )}
                    {apt.queue_position && (
                      <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-white px-3 py-1 text-xs font-bold text-ink shadow-soft">
                        <Clock className="size-3.5 text-accent" />
                        Queue Position #{apt.queue_position}
                      </span>
                    )}
                  </div>
                </div>

                <PatientAppointmentActions apt={apt} todayIso={todayIso} />
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
