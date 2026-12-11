"use client";

import Link from "next/link";
import { useActionState, useOptimistic, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCheck,
  ChevronLeft,
  Loader2,
  Phone,
  SendHorizontal,
  Video,
} from "lucide-react";
import { Icon3D } from "@/components/motion/icon-3d";
import type { PatientListItem } from "@/lib/patients/types";
import {
  sendTelehealthMessageAction,
  startTelehealthSessionAction,
} from "@/lib/telehealth/actions";
import type { TelehealthMessageItem, TelehealthSessionItem } from "@/lib/telehealth/types";

type TelehealthWorkspaceProps = {
  sessions: TelehealthSessionItem[];
  activeThread: { session: TelehealthSessionItem; messages: TelehealthMessageItem[] } | null;
  patients: PatientListItem[];
  currentUserName: string;
  currentUserRole: string;
  isPatient: boolean;
  canStartAsStaff: boolean;
  canReply: boolean;
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  return name.slice(0, 2).toUpperCase() || "OH";
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  } catch {
    return "Now";
  }
}

export function TelehealthWorkspace({
  sessions,
  activeThread,
  patients,
  currentUserName,
  currentUserRole,
  isPatient,
  canStartAsStaff,
  canReply,
}: TelehealthWorkspaceProps) {
  const [showNewForm, setShowNewForm] = useState(sessions.length === 0);
  const [draftText, setDraftText] = useState("");
  const formRef = useRef<HTMLFormElement>(null);

  const [startState, startAction, startPending] = useActionState(startTelehealthSessionAction, {
    status: "idle",
  });
  const [msgState, msgAction, msgPending] = useActionState(sendTelehealthMessageAction, {
    status: "idle",
  });

  const baseMessages = activeThread?.messages ?? [];
  const [optimisticMessages, addOptimisticMessage] = useOptimistic(
    baseMessages,
    (state: TelehealthMessageItem[], newMsg: TelehealthMessageItem) => [...state, newMsg],
  );

  function handleSendSubmit(formData: FormData) {
    const text = String(formData.get("message_text") ?? "").trim();
    if (!text || !activeThread) return;
    addOptimisticMessage({
      id: `temp-${Date.now()}`,
      visit: activeThread.session.id,
      sender_name: currentUserName,
      sender_role: currentUserRole,
      mode: "text",
      mode_label: "Private Text Message",
      message_text: text,
      created_at: new Date().toISOString(),
    });
    setDraftText("");
    msgAction(formData);
  }

  const peerName = activeThread
    ? isPatient
      ? activeThread.session.clinician_name || "PHC Care Team"
      : activeThread.session.patient_name
    : "";

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/85 px-4 py-3 text-xs text-amber-950">
        <div className="flex items-center gap-2.5">
          <AlertCircle className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            <span className="font-bold">Emergency Notice:</span> Remote chat supports non-emergency guidance. For urgent
            symptoms, visit your nearest PHC or <span className="font-semibold">Reference Hospital, Okene</span>.
          </p>
        </div>
        {(isPatient || canStartAsStaff) && (
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full bg-berry px-3.5 text-xs font-bold text-white transition-opacity hover:opacity-90"
          >
            <Video className="size-3.5" aria-hidden="true" />
            <span>{showNewForm ? "Hide New Request" : "New Consultation"}</span>
          </button>
        )}
      </div>

      {showNewForm && (isPatient || canStartAsStaff) && (
        <section className="rounded-3xl border border-line bg-white p-5 shadow-soft">
          <div className="flex items-center gap-3">
            <Icon3D name="appointment-telehealth" size="sm" interactive={false} />
            <div>
              <h2 className="text-sm font-bold text-ink">
                {isPatient ? "Start a Remote Consultation" : "Initiate Patient Telehealth Follow-Up"}
              </h2>
              <p className="text-xs text-muted">
                Connect securely with your Okene care team for non-emergency follow-up advice.
              </p>
            </div>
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
                  className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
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
                placeholder="Reason or symptoms (e.g. Antenatal follow-up question)"
                className={`h-10 rounded-2xl border border-line bg-warm px-3.5 text-xs text-ink outline-none focus:border-berry ${
                  canStartAsStaff ? "" : "sm:col-span-2"
                }`}
              />

              <select
                name="mode"
                defaultValue="text"
                className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
              >
                <option value="text">Private Text Consultation</option>
                <option value="audio_note">Audio Advice Summary</option>
                <option value="video_summary">Video Consultation Summary</option>
              </select>
            </div>

            <textarea
              name="initial_message"
              rows={2}
              placeholder="Write your opening message..."
              className="w-full rounded-2xl border border-line bg-warm p-3 text-xs text-ink outline-none focus:border-berry"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={startPending}
                className="inline-flex h-9 cursor-pointer items-center gap-2 rounded-full bg-berry px-5 text-xs font-bold text-white disabled:opacity-60"
              >
                {startPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                <span>{startPending ? "Starting..." : "Start Chat"}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Thread List */}
        <section className="rounded-3xl border border-line bg-white p-4 shadow-soft lg:col-span-4">
          <h2 className="px-1 text-sm font-bold text-ink">Conversations ({sessions.length})</h2>
          {sessions.length === 0 ? (
            <div className="mt-6 flex flex-col items-center py-6 text-center">
              <Icon3D name="appointment-telehealth" size="sm" interactive={false} />
              <p className="mt-3 text-xs font-semibold text-ink">No conversations yet</p>
              <p className="mt-1 max-w-52 text-[11px] text-muted">
                Start a consultation above to message your Okene healthcare team.
              </p>
            </div>
          ) : (
            <div className="mt-3 space-y-2">
              {sessions.map((s) => {
                const isSelected = activeThread?.session.id === s.id;
                const displayPerson = isPatient ? s.clinician_name || "PHC Care Team" : s.patient_name;
                return (
                  <Link
                    key={s.id}
                    href={`/telehealth?session=${s.id}`}
                    className={`flex items-center gap-3 rounded-2xl border p-3 text-xs transition-all duration-200 ${
                      isSelected
                        ? "border-berry/40 bg-blush/45 shadow-xs"
                        : "border-line bg-warm/60 hover:border-berry/25 hover:bg-soft/60"
                    }`}
                  >
                    <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-xs font-bold text-berry">
                      {getInitials(displayPerson)}
                      {!s.consultation_ended_at && (
                        <span className="absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-white bg-emerald-500" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-bold text-ink">{displayPerson}</p>
                        <span className="shrink-0 text-[10px] font-medium text-muted">
                          {s.consultation_ended_at ? "Closed" : "Active"}
                        </span>
                      </div>
                      <p className="truncate font-medium text-berry">{s.chief_complaint}</p>
                      <p className="truncate text-[11px] text-muted">
                        {s.latest_message || `${s.messages_count} message(s)`}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Chat Window — Matches Homepage MessagePreview Design */}
        <section className="lg:col-span-8">
          {!activeThread ? (
            <div className="flex min-h-[26rem] flex-col items-center justify-center rounded-[1.75rem] border border-line bg-white p-8 text-center shadow-lift">
              <Icon3D name="appointment-telehealth" size="md" interactive={false} />
              <h3 className="mt-4 text-base font-bold text-ink">Select a conversation</h3>
              <p className="mt-1 max-w-sm text-xs text-muted">
                Choose a consultation thread from the left panel or start a new consultation to chat with your care
                team.
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-[1.5rem] border border-line bg-white shadow-lift sm:rounded-[1.75rem]">
              {/* Chat Header (Matches MessagePreview) */}
              <div className="flex items-center gap-3 border-b border-line px-4 py-3.5">
                <Link
                  href="/telehealth"
                  aria-label="Back to conversations"
                  className="inline-flex size-8 items-center justify-center rounded-full text-muted hover:bg-soft hover:text-berry lg:hidden"
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </Link>
                <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-sm font-bold text-berry">
                  {getInitials(peerName)}
                  <span className="absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-white bg-emerald-500" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-ink">{peerName}</p>
                  <p className="truncate text-xs text-muted">
                    {activeThread.session.facility_name} ·{" "}
                    {activeThread.session.consultation_ended_at ? "Completed" : "Online"}
                  </p>
                </div>
                <span
                  title="Audio follow-up supported"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-berry"
                >
                  <Phone className="size-4" aria-hidden="true" />
                </span>
                <span
                  title="Video summary supported"
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-berry"
                >
                  <Video className="size-4" aria-hidden="true" />
                </span>
              </div>

              {/* Conversation Body (Matches MessagePreview) */}
              <div className="max-h-[26rem] min-h-[18rem] space-y-3 overflow-y-auto bg-warm px-4 py-5 text-[0.8125rem] sm:text-sm">
                <p className="mx-auto w-fit rounded-full bg-white px-3 py-1 text-[11px] font-medium text-muted shadow-xs">
                  {activeThread.session.chief_complaint}
                </p>

                {optimisticMessages.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted">
                    No messages yet. Type a message below to begin the conversation.
                  </p>
                ) : (
                  optimisticMessages.map((m) => {
                    const isMine =
                      m.sender_name === currentUserName ||
                      (isPatient && m.sender_role === "patient") ||
                      (!isPatient && m.sender_role !== "patient");
                    const isSending = m.id.startsWith("temp-");

                    return (
                      <div
                        key={m.id}
                        className={
                          isMine
                            ? "ml-auto max-w-[82%] rounded-2xl rounded-tr-md bg-berry px-4 py-2.5 text-white shadow-xs"
                            : "max-w-[82%] rounded-2xl rounded-tl-md border border-line bg-white px-4 py-2.5 text-ink shadow-xs"
                        }
                      >
                        {!isMine && (
                          <p className="mb-0.5 text-[11px] font-bold text-berry">{m.sender_name}</p>
                        )}
                        <p className="whitespace-pre-line leading-relaxed">{m.message_text}</p>
                        <span
                          className={`mt-1 flex items-center justify-end gap-1 text-[11px] ${
                            isMine ? "text-white/75" : "text-muted"
                          }`}
                        >
                          {isSending ? "Sending…" : formatTime(m.created_at)}
                          {isMine && <CheckCheck className="size-3.5" aria-hidden="true" />}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Message Input Bar (Matches MessagePreview) */}
              {canReply && (
                <form ref={formRef} action={handleSendSubmit} className="border-t border-line bg-white px-3.5 py-3">
                  {msgState.status === "error" && msgState.message && (
                    <p role="alert" className="mb-2 text-xs font-semibold text-rose-700">
                      {msgState.message}
                    </p>
                  )}

                  <input type="hidden" name="visit_id" value={activeThread.session.id} />
                  <input type="hidden" name="mode" value="text" />

                  <div className="flex items-center gap-2">
                    <input
                      name="message_text"
                      value={draftText}
                      onChange={(e) => setDraftText(e.target.value)}
                      required
                      placeholder="Write a message to your care team…"
                      className="h-10 flex-1 rounded-full border border-line bg-warm px-4 text-xs text-ink outline-none transition-colors focus:border-berry sm:text-sm"
                    />
                    <button
                      type="submit"
                      disabled={msgPending || !draftText.trim()}
                      aria-label="Send message"
                      className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-berry text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                    >
                      {msgPending ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <SendHorizontal className="size-4" aria-hidden="true" />
                      )}
                    </button>
                  </div>

                  {!isPatient && !activeThread.session.consultation_ended_at && (
                    <label className="mt-2.5 flex items-center gap-2 px-1 text-[11px] font-semibold text-muted">
                      <input type="checkbox" name="mark_completed" className="size-3.5 accent-berry" />
                      Mark consultation completed with this reply
                    </label>
                  )}
                </form>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
