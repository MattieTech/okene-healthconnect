"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useCallback, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Check,
  CheckCheck,
  ChevronLeft,
  Clock,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Mic,
  Paperclip,
  Pause,
  Phone,
  Play,
  SendHorizontal,
  Video,
  X,
} from "lucide-react";
import { Icon3D } from "@/components/motion/icon-3d";
import { ActionToastFeedback, useToast } from "@/components/ui/toast-provider";
import { VoiceNoteRecorder } from "@/components/telehealth/voice-note-recorder";
import { WebRtcCallOverlay } from "@/components/telehealth/webrtc-call-overlay";
import type { PatientListItem } from "@/lib/patients/types";
import { startTelehealthSessionAction } from "@/lib/telehealth/actions";
import type {
  PeerPresence,
  TelehealthCallItem,
  TelehealthMessageItem,
  TelehealthSessionItem,
  TelehealthThreadPayload,
} from "@/lib/telehealth/types";

type TelehealthWorkspaceProps = {
  sessions: TelehealthSessionItem[];
  activeThread: TelehealthThreadPayload | null;
  hasExplicitSelection: boolean;
  patients: PatientListItem[];
  currentUserId: string;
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

function formatBytes(bytes?: number | null): string {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDuration(secs?: number | null): string {
  const total = secs ?? 0;
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function renderTextWithLinks(text: string, isMine: boolean) {
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  const parts = text.split(urlRegex);
  return parts.map((part, idx) => {
    if (part.match(/^https?:\/\//)) {
      return (
        <a
          key={idx}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline break-all ${isMine ? "text-white hover:text-blush" : "text-berry hover:text-berry-dark"}`}
        >
          {part}
        </a>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function VoiceNoteBubblePlayer({
  src,
  durationSeconds,
  isMine,
}: {
  src: string;
  durationSeconds?: number | null;
  isMine: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(durationSeconds ?? 0);

  function togglePlay() {
    const el = audioRef.current;
    if (!el) return;
    if (playing) {
      el.pause();
      setPlaying(false);
    } else {
      void el
        .play()
        .then(() => setPlaying(true))
        .catch(() => setPlaying(false));
    }
  }

  return (
    <div className="flex min-w-[12rem] items-center gap-2.5 py-0.5">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(Math.round(d));
        }}
        onTimeUpdate={(e) => {
          const el = e.currentTarget;
          if (el.duration > 0) {
            setProgress((el.currentTime / el.duration) * 100);
          }
        }}
        onEnded={() => {
          setPlaying(false);
          setProgress(0);
        }}
        className="hidden"
      />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause voice note" : "Play voice note"}
        className={`inline-flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-full ${
          isMine ? "bg-white/20 text-white hover:bg-white/30" : "bg-blush text-berry hover:bg-berry/15"
        }`}
      >
        {playing ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
      </button>
      <div className="min-w-0 flex-1">
        <div className={`h-1.5 w-full overflow-hidden rounded-full ${isMine ? "bg-white/30" : "bg-line"}`}>
          <div
            className={`h-full rounded-full transition-all ${isMine ? "bg-white" : "bg-berry"}`}
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className={`mt-1 flex items-center justify-between text-[10px] ${isMine ? "text-white/80" : "text-muted"}`}>
          <span>Voice note</span>
          <span className="font-mono tabular-nums">{formatDuration(duration)}</span>
        </div>
      </div>
    </div>
  );
}

export function TelehealthWorkspace({
  sessions: initialSessions,
  activeThread: initialThread,
  hasExplicitSelection,
  patients,
  currentUserId,
  currentUserName,
  currentUserRole,
  isPatient,
  canStartAsStaff,
  canReply,
}: TelehealthWorkspaceProps) {
  const router = useRouter();
  const toast = useToast();
  const [sessions, setSessions] = useState<TelehealthSessionItem[]>(initialSessions);
  const [sessionInfo, setSessionInfo] = useState<TelehealthSessionItem | null>(initialThread?.session ?? null);
  const [messages, setMessages] = useState<TelehealthMessageItem[]>(initialThread?.messages ?? []);
  const [peerPresence, setPeerPresence] = useState<PeerPresence>(
    initialThread?.peer_presence ??
      initialThread?.session.peer_presence ?? { is_online: false, last_active_at: null, status_text: "Offline" },
  );
  const [incomingCall, setIncomingCall] = useState<TelehealthCallItem | null>(initialThread?.active_call ?? null);
  const [outgoingCallReq, setOutgoingCallReq] = useState<{ callType: "audio" | "video"; nonce: number } | null>(null);

  const [showNewForm, setShowNewForm] = useState(initialSessions.length === 0);
  const [draftText, setDraftText] = useState("");
  const [markCompleted, setMarkCompleted] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [sendingText, setSendingText] = useState(false);

  // Voice & attachment states
  const [recordingMode, setRecordingMode] = useState(false);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pendingFile, setPendingFile] = useState<{ file: File; previewUrl: string | null } | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const uploadXhrRef = useRef<XMLHttpRequest | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const seqRef = useRef(0);

  const [startState, startAction, startPending] = useActionState(startTelehealthSessionAction, {
    status: "idle",
  });

  useEffect(() => {
    if (startState.status === "success" && startState.sessionId) {
      const timer = window.setTimeout(() => {
        setShowNewForm(false);
        router.push(`/telehealth?session=${encodeURIComponent(startState.sessionId!)}`);
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [startState.status, startState.sessionId, router]);

  const activeVisitId = sessionInfo?.id ?? "";

  const refreshActiveThread = useCallback(async () => {
    if (!activeVisitId) return;
    try {
      const res = await fetch(`/api/telehealth/${encodeURIComponent(activeVisitId)}/messages`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as TelehealthThreadPayload;
      setSessionInfo(data.session);
      setMessages(data.messages);
      if (data.peer_presence) setPeerPresence(data.peer_presence);
      if (data.active_call && data.active_call.status === "ringing" && data.active_call.caller_id !== currentUserId) {
        setIncomingCall(data.active_call);
      } else if (!data.active_call && !outgoingCallReq) {
        setIncomingCall(null);
      }
    } catch {
      // Ignore transient poll failures
    }
  }, [activeVisitId, currentUserId, outgoingCallReq]);

  const refreshSessionsList = useCallback(async () => {
    try {
      const res = await fetch("/api/telehealth", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as { results?: TelehealthSessionItem[] };
      if (Array.isArray(data.results)) setSessions(data.results);
    } catch {
      // Ignore transient failures
    }
  }, []);

  // Poll active thread every 2.5s when tab visible
  useEffect(() => {
    if (!activeVisitId) return;
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshActiveThread();
      }
    }, 2500);
    return () => window.clearInterval(interval);
  }, [activeVisitId, refreshActiveThread]);

  // Poll sessions list every 8s for unread counts & presence
  useEffect(() => {
    const interval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshSessionsList();
      }
    }, 8000);
    return () => window.clearInterval(interval);
  }, [refreshSessionsList]);

  // Scroll to bottom when message count increases
  const msgCount = messages.length;
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgCount, activeVisitId]);

  function toProxyAttachmentUrl(backendUrl?: string | null): string | null {
    if (!backendUrl) return null;
    const prefix = "/api/v1/consultations/telehealth/";
    if (backendUrl.startsWith(prefix)) {
      return `/api/telehealth/${backendUrl.slice(prefix.length)}`;
    }
    return backendUrl;
  }

  async function handleSendText(e: React.FormEvent) {
    e.preventDefault();
    if (!activeVisitId) return;
    if (pendingFile) {
      await handleUploadPendingFile();
      return;
    }

    const text = draftText.trim();
    if (!text || sendingText) return;

    seqRef.current += 1;
    const clientMsgId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `c-${seqRef.current}`;
    const optimistic: TelehealthMessageItem = {
      id: `temp-${clientMsgId}`,
      visit: activeVisitId,
      sender_id: currentUserId,
      sender_name: currentUserName,
      sender_role: currentUserRole,
      mode: "text",
      mode_label: "Private Text Message",
      message_text: text,
      client_message_id: clientMsgId,
      created_at: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, optimistic]);
    setDraftText("");
    setSendError(null);
    setSendingText(true);

    try {
      const res = await fetch(`/api/telehealth/${encodeURIComponent(activeVisitId)}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message_text: text,
          mode: "text",
          client_message_id: clientMsgId,
          mark_completed: markCompleted,
        }),
      });
      const payload = (await res.json().catch(() => null)) as TelehealthMessageItem & { detail?: string } | null;
      if (!res.ok || !payload) {
        setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
        const msg = payload?.detail || "Could not send message. Please try again.";
        setSendError(msg);
        toast.error(msg, "Message Failed");
        setDraftText(text);
        return;
      }
      setMessages((prev) => prev.map((m) => (m.id === optimistic.id ? payload : m)));
      setMarkCompleted(false);
      void refreshSessionsList();
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== optimistic.id));
      setSendError("Network error while sending message.");
      setDraftText(text);
    } finally {
      setSendingText(false);
    }
  }

  function handleSelectFile(file: File | undefined) {
    setAttachMenuOpen(false);
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      setSendError("File is larger than the 10 MB limit.");
      return;
    }
    setSendError(null);
    const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setPendingFile({ file, previewUrl });
  }

  function clearPendingFile() {
    if (pendingFile?.previewUrl) URL.revokeObjectURL(pendingFile.previewUrl);
    setPendingFile(null);
    setUploadProgress(null);
  }

  function cancelUpload() {
    if (uploadXhrRef.current) {
      uploadXhrRef.current.abort();
      uploadXhrRef.current = null;
    }
    setUploadProgress(null);
  }

  async function handleUploadPendingFile() {
    if (!pendingFile || !activeVisitId) return;
    const { file } = pendingFile;
    const caption = draftText.trim();
    const clientMsgId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `f-${Date.now()}`;

    const formData = new FormData();
    formData.append("attachment", file);
    formData.append("mode", "attachment");
    formData.append("client_message_id", clientMsgId);
    if (caption) formData.append("message_text", caption);

    setSendError(null);
    setUploadProgress(1);

    await new Promise<void>((resolve) => {
      const xhr = new XMLHttpRequest();
      uploadXhrRef.current = xhr;
      xhr.open("POST", `/api/telehealth/${encodeURIComponent(activeVisitId)}/messages`);

      xhr.upload.onprogress = (evt) => {
        if (evt.lengthComputable) {
          setUploadProgress(Math.max(1, Math.round((evt.loaded / evt.total) * 100)));
        }
      };

      xhr.onload = () => {
        uploadXhrRef.current = null;
        setUploadProgress(null);
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const saved = JSON.parse(xhr.responseText) as TelehealthMessageItem;
            setMessages((prev) => [...prev, saved]);
            setDraftText("");
            clearPendingFile();
            void refreshSessionsList();
          } catch {
            void refreshActiveThread();
          }
        } else if (xhr.status === 413) {
          setSendError("File is too large for upload (max 4 MB). Please choose a smaller file.");
        } else {
          try {
            const err = JSON.parse(xhr.responseText) as { detail?: string };
            setSendError(err.detail || "Could not upload attachment.");
          } catch {
            setSendError(`Could not upload attachment (error ${xhr.status}).`);
          }
        }
        resolve();
      };

      xhr.onerror = () => {
        uploadXhrRef.current = null;
        setUploadProgress(null);
        setSendError("Network error during file upload.");
        resolve();
      };

      xhr.onabort = () => {
        uploadXhrRef.current = null;
        setUploadProgress(null);
        resolve();
      };

      xhr.send(formData);
    });
  }

  async function handleSendVoiceNote(blob: Blob, durationSeconds: number, mimeType: string) {
    if (!activeVisitId) return;
    const ext = mimeType.includes("ogg") ? "ogg" : mimeType.includes("mp4") ? "m4a" : "webm";
    const file = new File([blob], `voice-note-${Date.now()}.${ext}`, { type: mimeType });
    const clientMsgId = typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `v-${Date.now()}`;

    const formData = new FormData();
    formData.append("attachment", file);
    formData.append("mode", "audio_note");
    formData.append("audio_duration_seconds", String(durationSeconds));
    formData.append("client_message_id", clientMsgId);

    setSendError(null);
    try {
      const res = await fetch(`/api/telehealth/${encodeURIComponent(activeVisitId)}/messages`, {
        method: "POST",
        body: formData,
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => null)) as { detail?: string } | null;
        const msg = err?.detail || `Could not send voice note (error ${res.status}).`;
        setSendError(msg);
        toast.error(msg, "Voice Note Failed");
        return;
      }
      const saved = (await res.json()) as TelehealthMessageItem;
      setMessages((prev) => [...prev, saved]);
      setRecordingMode(false);
      toast.success("Voice note sent.", "Telehealth");
      void refreshSessionsList();
    } catch {
      setSendError("Network error while sending voice note. Please check your connection.");
    }
  }

  const peerName = sessionInfo
    ? isPatient
      ? sessionInfo.clinician_name || "PHC Care Team"
      : sessionInfo.patient_name
    : "";

  // Mobile: show list unless user explicitly selected ?session=...; Desktop: show both
  const mobileShowChat = hasExplicitSelection && Boolean(sessionInfo);

  return (
    <div className="space-y-4">
      <ActionToastFeedback state={startState} successTitle="Consultation Started" />
      {(outgoingCallReq || incomingCall) && sessionInfo && (
        <WebRtcCallOverlay
          key={incomingCall?.id ?? outgoingCallReq?.nonce ?? "call"}
          visitId={sessionInfo.id}
          currentUserId={currentUserId}
          peerName={peerName}
          outgoingRequest={outgoingCallReq}
          incomingCall={incomingCall}
          onClose={() => {
            setOutgoingCallReq(null);
            setIncomingCall(null);
            void refreshActiveThread();
          }}
        />
      )}

      {/* Top notice & New Consultation toggle */}
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200/80 bg-amber-50/85 px-4 py-2.5 text-xs text-amber-950 ${mobileShowChat ? "hidden lg:flex" : ""}`}>
        <div className="flex items-center gap-2.5">
          <AlertCircle className="size-4 shrink-0 text-amber-700" aria-hidden="true" />
          <p>
            <span className="font-bold">Emergency Notice:</span> For urgent symptoms, visit your nearest PHC or{" "}
            <span className="font-semibold">Reference Hospital, Okene</span>.
          </p>
        </div>
        {(isPatient || canStartAsStaff) && (
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white transition-opacity hover:opacity-90"
          >
            <Video className="size-3.5" aria-hidden="true" />
            <span>{showNewForm ? "Hide Form" : "New Consultation"}</span>
          </button>
        )}
      </div>

      {showNewForm && (isPatient || canStartAsStaff) && !mobileShowChat && (
        <section className="glass-panel-strong rounded-3xl p-5">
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
                  className="h-11 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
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
                className={`h-11 rounded-2xl border border-line bg-warm px-3.5 text-xs text-ink outline-none focus:border-berry ${
                  canStartAsStaff ? "" : "sm:col-span-2"
                }`}
              />

              <select
                name="mode"
                defaultValue="text"
                className="h-11 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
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
                className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-berry px-5 text-xs font-bold text-white disabled:opacity-60"
              >
                {startPending && <Loader2 className="size-3.5 animate-spin" aria-hidden="true" />}
                <span>{startPending ? "Starting..." : "Start Chat"}</span>
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Main Chat Split View */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left Thread List */}
        <section
          className={`glass-panel rounded-3xl p-3.5 sm:p-4 lg:col-span-4 ${
            mobileShowChat ? "hidden lg:block" : "block"
          }`}
        >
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
                const isSelected = sessionInfo?.id === s.id;
                const displayPerson = isPatient ? s.clinician_name || "PHC Care Team" : s.patient_name;
                const isOnline = Boolean(s.peer_presence?.is_online);
                const unread = s.unread_count ?? 0;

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
                    <span className="relative inline-flex size-11 shrink-0 items-center justify-center rounded-full bg-blush text-xs font-bold text-berry">
                      {getInitials(displayPerson)}
                      <span
                        title={s.peer_presence?.status_text || "Offline"}
                        className={`absolute right-0 bottom-0 size-3 rounded-full border-2 border-white ${
                          isOnline ? "bg-emerald-500" : "bg-slate-300"
                        }`}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate font-bold text-ink">{displayPerson}</p>
                        <span className="shrink-0 text-[10px] font-medium text-muted">
                          {s.latest_message_at ? formatTime(s.latest_message_at) : ""}
                        </span>
                      </div>
                      <p className="truncate font-medium text-berry">{s.chief_complaint}</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <p className="truncate text-[11px] text-muted">
                          {s.latest_message || `${s.messages_count} message(s)`}
                        </p>
                        {unread > 0 && (
                          <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-berry px-1.5 py-0.5 text-[10px] font-bold text-white">
                            {unread}
                          </span>
                        )}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Chat Window */}
        <section className={`min-w-0 lg:col-span-8 ${mobileShowChat ? "block" : "hidden lg:block"}`}>
          {!sessionInfo ? (
            <div className="glass-panel-strong flex min-h-[28rem] flex-col items-center justify-center rounded-[1.75rem] p-8 text-center">
              <Icon3D name="appointment-telehealth" size="md" interactive={false} />
              <h3 className="mt-4 text-base font-bold text-ink">Select a conversation</h3>
              <p className="mt-1 max-w-sm text-xs text-muted">
                Choose a consultation thread from the left panel or start a new consultation to chat with your care
                team.
              </p>
            </div>
          ) : (
            <div className="glass-panel-strong flex h-[calc(100dvh-10.5rem)] min-h-[28rem] flex-col overflow-hidden rounded-[1.25rem] sm:h-[38rem] sm:rounded-[1.75rem]">
              {/* Chat Header */}
              <div className="flex shrink-0 items-center gap-2.5 border-b border-line bg-white px-3 py-3 sm:gap-3 sm:px-4">
                <Link
                  href="/telehealth"
                  aria-label="Back to conversations"
                  className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted hover:bg-soft hover:text-berry lg:hidden"
                >
                  <ChevronLeft className="size-5" aria-hidden="true" />
                </Link>
                <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-sm font-bold text-berry">
                  {getInitials(peerName)}
                  <span
                    className={`absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-white ${
                      peerPresence.is_online ? "bg-emerald-500" : "bg-slate-300"
                    }`}
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-ink">{peerName}</p>
                  <p className="truncate text-[11px] text-muted">
                    <span className={peerPresence.is_online ? "font-semibold text-emerald-700" : ""}>
                      {peerPresence.status_text}
                    </span>
                    {" · "}
                    {sessionInfo.facility_name}
                  </p>
                </div>

                {canReply && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setOutgoingCallReq({ callType: "audio", nonce: Date.now() })}
                      aria-label="Start voice call"
                      title="Start voice call"
                      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-soft text-berry transition-colors hover:bg-blush"
                    >
                      <Phone className="size-4" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setOutgoingCallReq({ callType: "video", nonce: Date.now() })}
                      aria-label="Start video call"
                      title="Start video call"
                      className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-soft text-berry transition-colors hover:bg-blush"
                    >
                      <Video className="size-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              {/* Conversation Body */}
              <div className="flex-1 space-y-2.5 overflow-y-auto overflow-x-hidden bg-warm px-3 py-4 text-[0.8125rem] sm:px-4 sm:text-sm">
                <p className="mx-auto w-fit max-w-full rounded-full bg-white px-3 py-1 text-center text-[11px] font-medium text-muted shadow-xs">
                  {sessionInfo.chief_complaint}
                </p>

                {messages.length === 0 ? (
                  <p className="py-10 text-center text-xs text-muted">
                    No messages yet. Write a message, record a voice note, or attach a document below.
                  </p>
                ) : (
                  messages.map((m) => {
                    if (m.mode === "call_log") {
                      return (
                        <div key={m.id} className="flex justify-center py-1">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-[11px] font-medium text-muted shadow-xs">
                            <Phone className="size-3 text-berry" />
                            {m.message_text} · {formatTime(m.created_at)}
                          </span>
                        </div>
                      );
                    }

                    // CRITICAL: Always determine alignment strictly by authenticated user ID
                    const isMine = m.sender_id === currentUserId;
                    const isSending = m.id.startsWith("temp-");
                    const proxyAttachment = toProxyAttachmentUrl(m.attachment_url);
                    const isImage = Boolean(m.attachment_mime?.startsWith("image/"));
                    const isAudio = m.mode === "audio_note" || Boolean(m.attachment_mime?.startsWith("audio/"));

                    return (
                      <div key={m.id} className={`flex ${isMine ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[85%] min-w-0 break-words rounded-2xl px-3.5 py-2.5 shadow-xs sm:max-w-[75%] ${
                            isMine
                              ? "rounded-tr-sm bg-berry text-white"
                              : "rounded-tl-sm border border-line bg-white text-ink"
                          }`}
                        >
                          {!isMine && (
                            <p className="mb-0.5 text-[11px] font-bold text-berry">{m.sender_name}</p>
                          )}

                          {proxyAttachment && isImage && (
                            <a
                              href={`${proxyAttachment}?download=1`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="mb-1.5 block overflow-hidden rounded-xl"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={proxyAttachment}
                                alt={m.attachment_name || "Shared medical image"}
                                className="max-h-56 w-full rounded-xl object-cover"
                              />
                            </a>
                          )}

                          {proxyAttachment && isAudio && (
                            <VoiceNoteBubblePlayer
                              src={proxyAttachment}
                              durationSeconds={m.audio_duration_seconds}
                              isMine={isMine}
                            />
                          )}

                          {proxyAttachment && !isImage && !isAudio && (
                            <a
                              href={`${proxyAttachment}?download=1`}
                              className={`mb-1.5 flex items-center gap-2.5 rounded-xl border px-3 py-2 text-xs ${
                                isMine
                                  ? "border-white/25 bg-white/10 text-white hover:bg-white/20"
                                  : "border-line bg-warm text-ink hover:bg-soft"
                              }`}
                            >
                              <FileText className="size-4 shrink-0" />
                              <div className="min-w-0 flex-1">
                                <p className="truncate font-semibold">{m.attachment_name || "Document"}</p>
                                {m.attachment_size && (
                                  <p className={`text-[10px] ${isMine ? "text-white/75" : "text-muted"}`}>
                                    {formatBytes(m.attachment_size)}
                                  </p>
                                )}
                              </div>
                              <Download className="size-4 shrink-0" />
                            </a>
                          )}

                          {m.message_text && (
                            <p className="whitespace-pre-wrap leading-relaxed [overflow-wrap:anywhere]">
                              {renderTextWithLinks(m.message_text, isMine)}
                            </p>
                          )}

                          <span
                            className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${
                              isMine ? "text-white/80" : "text-muted"
                            }`}
                          >
                            <span>{isSending ? "Sending…" : formatTime(m.created_at)}</span>
                            {isMine &&
                              (isSending ? (
                                <Clock className="size-3" aria-label="Sending" />
                              ) : m.read_at ? (
                                <CheckCheck className="size-3.5 text-sky-200" aria-label="Read" />
                              ) : m.delivered_at ? (
                                <CheckCheck className="size-3.5" aria-label="Delivered" />
                              ) : (
                                <Check className="size-3.5" aria-label="Sent" />
                              ))}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Input Bar */}
              {canReply && (
                <div className="relative shrink-0 border-t border-line bg-white px-2.5 py-2.5 sm:px-3.5 sm:py-3">
                  {sendError && (
                    <p role="alert" className="mb-2 rounded-xl bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700">
                      {sendError}
                    </p>
                  )}

                  {/* Pending file preview */}
                  {pendingFile && (
                    <div className="mb-2 flex items-center justify-between gap-2 rounded-2xl border border-line bg-warm px-3 py-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2.5">
                        {pendingFile.previewUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={pendingFile.previewUrl}
                            alt="Preview"
                            className="size-10 shrink-0 rounded-lg object-cover"
                          />
                        ) : (
                          <FileText className="size-5 shrink-0 text-berry" />
                        )}
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{pendingFile.file.name}</p>
                          <p className="text-[11px] text-muted">{formatBytes(pendingFile.file.size)}</p>
                          {uploadProgress !== null && (
                            <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-line">
                              <div className="h-full bg-berry transition-all" style={{ width: `${uploadProgress}%` }} />
                            </div>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={uploadProgress !== null ? cancelUpload : clearPendingFile}
                        aria-label={uploadProgress !== null ? "Cancel upload" : "Remove attachment"}
                        className="inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-white hover:text-rose-700"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  )}

                  {/* Attachment popover menu */}
                  {attachMenuOpen && (
                    <div className="absolute bottom-16 left-3 z-20 w-56 rounded-2xl border border-line bg-white p-1.5 shadow-lift">
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-ink hover:bg-soft"
                      >
                        <ImageIcon className="size-4 text-berry" />
                        <span>Photo / Medical Image</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => docInputRef.current?.click()}
                        className="flex w-full cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold text-ink hover:bg-soft"
                      >
                        <FileText className="size-4 text-berry" />
                        <span>PDF / Lab Document</span>
                      </button>
                    </div>
                  )}

                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      handleSelectFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                  <input
                    ref={docInputRef}
                    type="file"
                    accept=".pdf,.txt,.csv,.doc,.docx,application/pdf,text/plain,text/csv,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                    className="hidden"
                    onChange={(e) => {
                      handleSelectFile(e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />

                  {recordingMode ? (
                    <VoiceNoteRecorder
                      onSendVoiceNote={handleSendVoiceNote}
                      onCancel={() => setRecordingMode(false)}
                    />
                  ) : (
                    <form onSubmit={handleSendText} className="space-y-2">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <button
                          type="button"
                          onClick={() => setAttachMenuOpen((o) => !o)}
                          aria-label="Attach file or image"
                          className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors hover:bg-soft hover:text-berry"
                        >
                          <Paperclip className="size-5" aria-hidden="true" />
                        </button>

                        <input
                          name="message_text"
                          value={draftText}
                          onChange={(e) => setDraftText(e.target.value)}
                          placeholder={pendingFile ? "Add a caption (optional)…" : "Type a message…"}
                          className="h-11 min-w-0 flex-1 rounded-full border border-line bg-warm px-4 text-sm text-ink outline-none transition-colors focus:border-berry"
                        />

                        {!draftText.trim() && !pendingFile ? (
                          <button
                            type="button"
                            onClick={() => {
                              setAttachMenuOpen(false);
                              setRecordingMode(true);
                            }}
                            aria-label="Record voice note"
                            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-soft text-berry transition-colors hover:bg-blush"
                          >
                            <Mic className="size-5" aria-hidden="true" />
                          </button>
                        ) : (
                          <button
                            type="submit"
                            disabled={sendingText || uploadProgress !== null}
                            aria-label="Send message"
                            className="inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full bg-berry text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                          >
                            {sendingText || uploadProgress !== null ? (
                              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                            ) : (
                              <SendHorizontal className="size-4" aria-hidden="true" />
                            )}
                          </button>
                        )}
                      </div>

                      {!isPatient && !sessionInfo.consultation_ended_at && (
                        <label className="flex items-center gap-2 px-2 text-[11px] font-semibold text-muted">
                          <input
                            type="checkbox"
                            checked={markCompleted}
                            onChange={(e) => setMarkCompleted(e.target.checked)}
                            className="size-3.5 accent-berry"
                          />
                          Mark consultation completed with this reply
                        </label>
                      )}
                    </form>
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
