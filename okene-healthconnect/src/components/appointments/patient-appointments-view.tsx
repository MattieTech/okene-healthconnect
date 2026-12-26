"use client";

import { useActionState, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { CalendarPlus, CheckCircle2, ClipboardList, Clock, Mic, RefreshCw, XCircle } from "lucide-react";
import { AppointmentVoiceAttachment } from "@/components/appointments/appointment-voice-attachment";
import { VoiceAppointmentBooker } from "@/components/appointments/voice-appointment-booker";
import {
  bookAppointmentAction,
  cancelAppointmentAction,
  rescheduleAppointmentAction,
  type AppointmentActionState,
} from "@/lib/appointments/actions";
import type { AppointmentItem, FacilitySummary, ServiceCatalogueItem } from "@/lib/appointments/types";
import type { PatientEhrRecord } from "@/lib/patients/types";
import { Icon3D } from "@/components/motion/icon-3d";
import { DURATION, EASE_CALM, SPRING_GENTLE } from "@/components/motion/motion-config";
import { Reveal } from "@/components/motion/scroll-reveal";
import { ActionToastFeedback } from "@/components/ui/toast-provider";

function PatientAppointmentActions({ apt, todayIso }: { apt: AppointmentItem; todayIso: string }) {
  const [mode, setMode] = useState<"none" | "reschedule" | "cancel">("none");
  const prefersReduced = useReducedMotion();
  const [reschedState, reschedAction, reschedPending] = useActionState<AppointmentActionState, FormData>(rescheduleAppointmentAction, { status: "idle" });
  const [cancelState, cancelAction, cancelPending] = useActionState<AppointmentActionState, FormData>(cancelAppointmentAction, { status: "idle" });

  if (!["scheduled", "missed"].includes(apt.status)) return null;

  return (
    <div className="mt-3 space-y-2 border-t border-line pt-3">
      <ActionToastFeedback state={reschedState} successTitle="Appointment Rescheduled" />
      <ActionToastFeedback state={cancelState} successTitle="Appointment Cancelled" />
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setMode((m) => (m === "reschedule" ? "none" : "reschedule"))}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-semibold text-berry transition-all duration-150 hover:border-accent/40 hover:bg-soft active:scale-95"
        >
          <RefreshCw className="size-3" /> Reschedule
        </button>
        <button
          type="button"
          onClick={() => setMode((m) => (m === "cancel" ? "none" : "cancel"))}
          className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-line bg-white px-3 text-xs font-medium text-muted transition-all duration-150 hover:border-accent/40 hover:text-berry active:scale-95"
        >
          <XCircle className="size-3" /> Cancel Visit
        </button>
      </div>

      <AnimatePresence initial={false}>
        {mode === "reschedule" && (
          <motion.form
            key="reschedule"
            action={reschedAction}
            initial={prefersReduced ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: DURATION.fast, ease: EASE_CALM }}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-line/80 bg-white p-3 text-xs shadow-soft"
          >
            <input type="hidden" name="appointment_id" value={apt.id} />
            <input type="date" name="scheduled_date" min={todayIso} required className="h-9 rounded-lg border border-line px-2.5 focus:border-accent focus:outline-none" />
            <input type="time" name="scheduled_time" className="h-9 rounded-lg border border-line px-2.5 focus:border-accent focus:outline-none" />
            <button type="submit" disabled={reschedPending} className="h-9 cursor-pointer rounded-lg bg-berry px-3 font-semibold text-white transition-colors hover:bg-berry-dark active:scale-95 disabled:opacity-60">
              {reschedPending ? "Saving…" : "Save New Date"}
            </button>
            {reschedState.message && <span className="w-full font-semibold text-berry">{reschedState.message}</span>}
          </motion.form>
        )}

        {mode === "cancel" && (
          <motion.form
            key="cancel"
            action={cancelAction}
            initial={prefersReduced ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
            transition={{ duration: DURATION.fast, ease: EASE_CALM }}
            className="flex flex-wrap items-center gap-2 rounded-xl border border-line/80 bg-white p-3 text-xs shadow-soft"
          >
            <input type="hidden" name="appointment_id" value={apt.id} />
            <input
              name="cancellation_reason"
              required
              placeholder="Reason for cancellation *"
              className="h-9 flex-1 rounded-lg border border-line px-2.5 focus:border-accent focus:outline-none"
            />
            <button type="submit" disabled={cancelPending} className="h-9 cursor-pointer rounded-lg bg-berry px-3 font-semibold text-white transition-colors hover:bg-berry-dark active:scale-95 disabled:opacity-60">
              {cancelPending ? "Cancelling…" : "Confirm"}
            </button>
            {cancelState.message && <span className="w-full font-semibold text-berry">{cancelState.message}</span>}
          </motion.form>
        )}
      </AnimatePresence>
    </div>
  );
}

const BOOKING_STEPS = [
  { id: 1, label: "Centre & Service" },
  { id: 2, label: "Date & Time" },
  { id: 3, label: "Confirm Visit" },
] as const;

export function PatientAppointmentsView({
  appointments,
  facilities,
  services,
  profiles,
  todayIso,
  initialMode = "manual",
}: {
  appointments: AppointmentItem[];
  facilities: FacilitySummary[];
  services: ServiceCatalogueItem[];
  profiles: PatientEhrRecord[];
  todayIso: string;
  initialMode?: "voice" | "manual";
}) {
  const prefersReduced = useReducedMotion();
  const [bookingMode, setBookingMode] = useState<"voice" | "manual">(initialMode);
  const [selectedService, setSelectedService] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayIso);
  const [bookState, bookAction, bookPending] = useActionState<AppointmentActionState, FormData>(bookAppointmentAction, { status: "idle" });

  const activeStep = bookState.status === "success" ? 3 : selectedService && selectedDate ? 3 : selectedService ? 2 : 1;

  return (
    <div data-tour="patient-appointments-workspace" className="space-y-6">
      <ActionToastFeedback state={bookState} successTitle="Appointment Booked" />
      {/* Book Appointment Form */}
      <Reveal>
        <section className="glass-panel-strong rounded-3xl p-6 sm:p-7">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Icon3D name="appointment-telehealth" size="sm" interactive={false} />
              <div>
                <h2 className="text-lg font-bold text-ink">Book an Appointment at a Participating Okene PHC</h2>
                <p className="text-xs text-muted">Choose your facility, service category and preferred visit date.</p>
              </div>
            </div>

            {/* Animated 3-step booking progress indicator */}
            <ol aria-label="Booking progress" className="flex items-center gap-2">
              {BOOKING_STEPS.map((step) => {
                const done = activeStep > step.id || (bookState.status === "success" && step.id === 3);
                const current = activeStep === step.id && !done;
                return (
                  <li key={step.id} className="flex items-center gap-1.5">
                    <motion.span
                      layout
                      transition={SPRING_GENTLE}
                      className={`inline-flex size-6 items-center justify-center rounded-full text-[0.7rem] font-bold transition-colors ${
                        done
                          ? "bg-emerald-600 text-white"
                          : current
                            ? "bg-berry text-white shadow-soft"
                            : "bg-soft text-muted"
                      }`}
                    >
                      {done ? <CheckCircle2 className="size-3.5" aria-hidden="true" /> : step.id}
                    </motion.span>
                    <span className={`hidden text-xs font-medium sm:inline ${current || done ? "text-ink" : "text-muted"}`}>
                      {step.label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              data-tour="patient-voice-booking-option"
              onClick={() => setBookingMode("voice")}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-all ${
                bookingMode === "voice"
                  ? "border-berry bg-blush/50 text-berry shadow-xs"
                  : "border-line bg-warm text-ink hover:border-berry/35"
              }`}
            >
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-berry text-white">
                <Mic className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-extrabold">A. Book by Voice</p>
                <p className="text-xs text-muted">Speak naturally — no typing needed</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setBookingMode("manual")}
              className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 text-left transition-all ${
                bookingMode === "manual"
                  ? "border-berry bg-blush/50 text-berry shadow-xs"
                  : "border-line bg-warm text-ink hover:border-berry/35"
              }`}
            >
              <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-soft text-berry">
                <ClipboardList className="size-5" aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-extrabold">B. Book Manually</p>
                <p className="text-xs text-muted">Choose clinic, service, and date yourself</p>
              </div>
            </button>
          </div>

          {bookingMode === "voice" ? (
            <div className="mt-5">
              <VoiceAppointmentBooker
                facilities={facilities}
                services={services}
                profiles={profiles}
                todayIso={todayIso}
                onSwitchToManual={() => setBookingMode("manual")}
              />
            </div>
          ) : (
            <>
              <AnimatePresence>
                {bookState.message && (
                  <motion.p
                    role="status"
                    initial={prefersReduced ? false : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: DURATION.fast, ease: EASE_CALM }}
                    className={`mt-4 rounded-2xl border px-4 py-3 text-xs font-semibold ${
                      bookState.status === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                        : "border-accent/40 bg-soft text-berry"
                    }`}
                  >
                    {bookState.message}
                  </motion.p>
                )}
              </AnimatePresence>

              <form action={bookAction} className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {profiles.length > 0 && (
              <div>
                <label className="block text-xs font-semibold text-ink">Who is this visit for? *</label>
                <select
                  name="patient_id"
                  defaultValue={profiles[0].id}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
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
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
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
                value={selectedService}
                onChange={(e) => setSelectedService(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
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
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                required
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">Preferred Time</label>
              <input
                type="time"
                name="scheduled_time"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-ink">Symptoms / Visit Notes</label>
              <input
                name="reason"
                placeholder="Brief reason for visit (optional)"
                className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink transition-colors focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>

            <div className="flex justify-end sm:col-span-2 lg:col-span-3">
              <button
                type="submit"
                disabled={bookPending}
                className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-berry px-6 text-sm font-semibold text-white shadow-soft transition-[transform,background-color,box-shadow] duration-200 hover:-translate-y-0.5 hover:bg-berry-dark hover:shadow-lift active:scale-[0.98] disabled:opacity-60"
              >
                <CalendarPlus className="size-4" />
                {bookPending ? "Booking Appointment…" : "Confirm Appointment"}
              </button>
            </div>
          </form>
            </>
          )}
        </section>
      </Reveal>

      {/* Patient Appointments & Live Queue Position */}
      <Reveal delay={0.08}>
        <section id="my-appointments" className="scroll-mt-20 rounded-3xl border border-line bg-white p-6 shadow-soft sm:p-7">
          <h2 className="text-lg font-bold text-ink">Your Appointments &amp; Live Queue Status ({appointments.length})</h2>

          {appointments.length === 0 ? (
            <div className="mt-6 flex flex-col items-center rounded-2xl border border-dashed border-line bg-warm px-6 py-10 text-center">
              <Icon3D name="appointment-telehealth" size="lg" ambient />
              <p className="mt-4 text-sm font-semibold text-ink">No appointments booked yet</p>
              <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted">
                Use the booking form above to schedule your next antenatal, child health, or general PHC visit.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              {appointments.map((apt, idx) => (
                <motion.article
                  key={apt.id}
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: DURATION.base, delay: Math.min(idx * 0.04, 0.24), ease: EASE_CALM }}
                  className="rounded-2xl border border-line bg-warm p-4 transition-[border-color,box-shadow] duration-200 hover:border-accent/35 hover:shadow-soft sm:p-5"
                >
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

                  <AppointmentVoiceAttachment apt={apt} />
                  <PatientAppointmentActions apt={apt} todayIso={todayIso} />
                </motion.article>
              ))}
            </div>
          )}
        </section>
      </Reveal>
    </div>
  );
}
