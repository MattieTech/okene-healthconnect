"use client";

import Link from "next/link";
import { useActionState } from "react";
import { AlertCircle, MessageCircle, Send, Video } from "lucide-react";
import type { PatientListItem } from "@/lib/patients/types";
import {
  INITIAL_TELEHEALTH_STATE,
  sendTelehealthMessageAction,
  startTelehealthSessionAction,
} from "@/lib/telehealth/actions";
import type { TelehealthMessageItem, TelehealthSessionItem } from "@/lib/telehealth/types";

type TelehealthWorkspaceProps = {
  sessions: TelehealthSessionItem[];
  activeThread: { session: TelehealthSessionItem; messages: TelehealthMessageItem[] } | null;
  patients: PatientListItem[];
  isPatient: boolean;
  canStartAsStaff: boolean;
  canReply: boolean;
};

export function TelehealthWorkspace({
  sessions,
  activeThread,
  patients,
  isPatient,
  canStartAsStaff,
  canReply,
}: TelehealthWorkspaceProps) {
  const [startState, startAction, startPending] = useActionState(
    startTelehealthSessionAction,
    INITIAL_TELEHEALTH_STATE,
  );
  const [msgState, msgAction, msgPending] = useActionState(
    sendTelehealthMessageAction,
    INITIAL_TELEHEALTH_STATE,
  );

  return (
    <div className="space-y-6">
      <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950">
        <div className="flex items-start gap-2.5">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-amber-700" aria-hidden="true" />
          <div>
            <p className="font-bold">Remote Consultation &amp; Emergency Disclaimer</p>
            <p className="mt-0.5">
              Telehealth messaging supports non-emergency follow-ups, maternal/child guidance, and remote medical
              advice. For severe bleeding, difficulty breathing, convulsions, or unconsciousness, go immediately to your
              nearest PHC or <span className="font-semibold">Reference Hospital, Okene</span>.
            </p>
          </div>
        </div>
      </div>

      {(isPatient || canStartAsStaff) && (
        <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
          <div className="flex items-center gap-2">
            <Video className="size-5 text-berry" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">
              {isPatient ? "Request Remote Consultation with Your PHC Team" : "Initiate Telehealth Follow-Up"}
            </h2>
          </div>

          <form action={startAction} className="mt-4 space-y-3">
            {startState.status !== "idle" && startState.message && (
              <div
                role="status"
                className={`rounded-2xl border px-3 py-2 text-xs font-semibold ${
                  startState.status === "error"
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                {startState.message}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              {canStartAsStaff && (
                <select
                  name="patient_id"
                  required
                  defaultValue=""
                  className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
                >
                  <option value="" disabled>
                    Select facility patient...
                  </option>
                  {patients.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.full_name} ({p.patient_number})
                    </option>
                  ))}
                </select>
              )}

              <input
                name="chief_complaint"
                required
                placeholder="Reason / Symptoms (e.g. Postnatal BP check question)"
                className={`h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink ${
                  canStartAsStaff ? "" : "sm:col-span-2"
                }`}
              />

              <select
                name="mode"
                defaultValue="text"
                className="h-9 rounded-xl border border-line bg-soft/50 px-3 text-xs text-ink"
              >
                <option value="text">Private Text Consultation</option>
                <option value="audio_note">Audio Consultation Note</option>
                <option value="video_summary">Video Consultation Summary</option>
              </select>
            </div>

            <textarea
              name="initial_message"
              rows={2}
              placeholder="Write your initial message or clinical advice..."
              className="w-full rounded-2xl border border-line bg-soft/50 p-3 text-xs text-ink"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={startPending}
                className="inline-flex h-9 items-center rounded-full bg-berry px-5 text-xs font-bold text-white"
              >
                {startPending ? "Starting..." : "Start Remote Consultation"}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-5">
        <section className="rounded-3xl border border-line bg-white p-5 shadow-xs lg:col-span-2">
          <h2 className="text-base font-bold text-ink">Telehealth Sessions ({sessions.length})</h2>
          {sessions.length === 0 ? (
            <p className="mt-4 text-sm text-muted">No remote consultation sessions yet.</p>
          ) : (
            <div className="mt-3 space-y-2.5">
              {sessions.map((s) => {
                const isSelected = activeThread?.session.id === s.id;
                return (
                  <Link
                    key={s.id}
                    href={`/telehealth?session=${s.id}`}
                    className={`block rounded-2xl border p-3.5 text-xs transition-colors ${
                      isSelected ? "border-berry bg-blush/50" : "border-line bg-warm/60 hover:bg-soft"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-berry">{s.visit_number}</span>
                      <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-ink border border-line">
                        {s.consultation_ended_at ? "Completed" : "Active"}
                      </span>
                    </div>
                    <p className="mt-1 font-bold text-ink">{s.patient_name}</p>
                    <p className="text-muted">{s.chief_complaint}</p>
                    <p className="mt-1 text-[11px] text-muted">
                      {s.facility_name} · {s.messages_count} message(s)
                    </p>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-3xl border border-line bg-white p-6 shadow-xs lg:col-span-3">
          {!activeThread ? (
            <div className="flex h-full min-h-48 flex-col items-center justify-center text-center text-sm text-muted">
              <MessageCircle className="size-8 text-berry/40" aria-hidden="true" />
              <p className="mt-2">Select a telehealth session on the left to view or send messages.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="border-b border-line pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-base font-extrabold text-ink">
                    {activeThread.session.visit_number} — {activeThread.session.patient_name}
                  </h2>
                  <span className="text-xs text-muted">{activeThread.session.facility_name}</span>
                </div>
                <p className="mt-1 text-xs text-berry font-semibold">
                  Complaint: {activeThread.session.chief_complaint}
                </p>
              </div>

              <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
                {activeThread.messages.length === 0 ? (
                  <p className="text-xs text-muted">No messages in this thread yet.</p>
                ) : (
                  activeThread.messages.map((m) => (
                    <div key={m.id} className="rounded-2xl border border-line bg-warm/60 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-bold text-ink">
                          {m.sender_name}{" "}
                          <span className="font-normal text-berry">({m.sender_role})</span>
                        </span>
                        <span className="text-[11px] text-muted">
                          {m.mode_label} · {new Date(m.created_at).toLocaleString()}
                        </span>
                      </div>
                      <p className="mt-1.5 whitespace-pre-line text-ink">{m.message_text}</p>
                    </div>
                  ))
                )}
              </div>

              {canReply && (
                <form action={msgAction} className="space-y-3 border-t border-line pt-4">
                  <input type="hidden" name="visit_id" value={activeThread.session.id} />
                  {msgState.status !== "idle" && msgState.message && (
                    <p
                      role="status"
                      className={`text-xs font-semibold ${
                        msgState.status === "error" ? "text-rose-700" : "text-emerald-700"
                      }`}
                    >
                      {msgState.message}
                    </p>
                  )}

                  <textarea
                    name="message_text"
                    required
                    rows={2}
                    placeholder="Type clinical advice or follow-up message..."
                    className="w-full rounded-2xl border border-line bg-soft/50 p-3 text-xs text-ink"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {!isPatient && (
                      <label className="flex items-center gap-2 text-xs font-semibold text-ink">
                        <input type="checkbox" name="mark_completed" className="size-4 accent-berry" />
                        Mark consultation completed
                      </label>
                    )}
                    <button
                      type="submit"
                      disabled={msgPending}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white"
                    >
                      <Send className="size-3.5" aria-hidden="true" />
                      <span>{msgPending ? "Sending..." : "Send Message"}</span>
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
