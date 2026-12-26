"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  CalendarPlus,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Edit3,
  Loader2,
  Mic,
  MicOff,
  PhoneCall,
  Trash2,
  Volume2,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { type AppointmentActionState } from "@/lib/appointments/actions";
import type { FacilitySummary, ServiceCatalogueItem } from "@/lib/appointments/types";
import type { PatientEhrRecord } from "@/lib/patients/types";
import { ActionToastFeedback } from "@/components/ui/toast-provider";

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = { isFinal: boolean; 0: SpeechRecognitionAlternativeLike };
type SpeechRecognitionEventLike = { results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionErrorEventLike = { error: string };
type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

type WindowWithSpeech = Window & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
};

const EMERGENCY_PATTERNS = [
  /chest pain/i,
  /trouble breathing/i,
  /can'?t breathe/i,
  /cannot breathe/i,
  /shortness of breath/i,
  /heavy bleeding/i,
  /severe bleeding/i,
  /unconscious/i,
  /fainted/i,
  /convulsion/i,
  /seizure/i,
  /stroke/i,
  /severe pain/i,
  /water broke/i,
  /emergency/i,
];

function addDaysIso(baseIso: string, days: number): string {
  const dt = new Date(`${baseIso}T00:00:00`);
  dt.setDate(dt.getDate() + days);
  return dt.toISOString().slice(0, 10);
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  for (const type of candidates) {
    if (MediaRecorder.isTypeSupported(type)) return type;
  }
  return "";
}

function extensionForMime(mimeType: string): string {
  const lower = mimeType.toLowerCase();
  if (lower.includes("ogg")) return "ogg";
  if (lower.includes("mp4") || lower.includes("m4a")) return "mp4";
  if (lower.includes("wav")) return "wav";
  return "webm";
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function firstApiError(payload: Record<string, unknown> | null, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload.detail === "string" && payload.detail) return payload.detail;
  for (const val of Object.values(payload)) {
    if (Array.isArray(val) && typeof val[0] === "string") return val[0];
    if (typeof val === "string" && val.trim()) return val;
  }
  return fallback;
}

function facilitySupportsService(facility: FacilitySummary | undefined, service: ServiceCatalogueItem | undefined): boolean {
  if (!facility || !service) return true;
  const cap = (service.requires_capability || "").trim();
  if (!cap) return true;
  return Boolean((facility as unknown as Record<string, unknown>)[cap]);
}

function resolveVoiceAppointment(
  text: string,
  facilities: FacilitySummary[],
  services: ServiceCatalogueItem[],
  profiles: PatientEhrRecord[],
  todayIso: string,
) {
  const lower = text.toLowerCase();

  // 1. Emergency check (never auto-diagnose; only warn for urgent red-flag phrases)
  const isUrgent = EMERGENCY_PATTERNS.some((rx) => rx.test(lower));

  // 2. Facility match against DB facilities, with automatic fallback to patient's primary PHC
  let matchedFacilityId = "";
  for (const f of facilities) {
    const tokens = [f.name, f.ward]
      .join(" ")
      .toLowerCase()
      .split(/[\s/,-]+/)
      .filter(
        (t) =>
          t.length >= 4 &&
          !["health", "centre", "center", "primary", "clinic", "post", "hospital", "okene"].includes(t),
      );
    if (tokens.some((tok) => lower.includes(tok))) {
      matchedFacilityId = f.id;
      break;
    }
  }
  const resolvedFacilityId =
    matchedFacilityId || profiles[0]?.primary_facility?.id || facilities[0]?.id || "";
  const resolvedFacility = facilities.find((f) => f.id === resolvedFacilityId);

  // 3. Date match, with automatic fallback to today
  let matchedDate = "";
  if (/\btomorrow\b/i.test(lower)) {
    matchedDate = addDaysIso(todayIso, 1);
  } else if (/\btoday\b|\bnow\b/i.test(lower)) {
    matchedDate = todayIso;
  } else if (/\bnext week\b/i.test(lower)) {
    matchedDate = addDaysIso(todayIso, 7);
  } else {
    const weekdays = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
    const base = new Date(`${todayIso}T00:00:00`);
    for (let i = 0; i < weekdays.length; i++) {
      if (new RegExp(`\\b${weekdays[i]}\\b`, "i").test(lower)) {
        const diff = (i - base.getDay() + 7) % 7 || 7;
        matchedDate = addDaysIso(todayIso, diff);
        break;
      }
    }
  }
  const resolvedDate = matchedDate || todayIso;

  // 4. Service category match (English + common Nigerian/Pidgin health phrases), fallback to Outpatient
  const findByCategory = (cat: string) => {
    const item = services.find((s) => s.category === cat);
    return item && facilitySupportsService(resolvedFacility, item) ? item.id : "";
  };

  let matchedServiceId = "";
  if (/antenatal|pregnant|pregnancy|anc|baby bump|belle/i.test(lower)) {
    matchedServiceId = findByCategory("anc");
  } else if (/postnatal|after birth|newborn|just born/i.test(lower)) {
    matchedServiceId = findByCategory("pnc");
  } else if (/immunisation|immunization|vaccine|vaccination|child|pikin|polio|pentavalent|inject/i.test(lower)) {
    matchedServiceId = findByCategory("immunisation");
  } else if (/family planning|contraceptive/i.test(lower)) {
    matchedServiceId = findByCategory("family_planning");
  } else if (/blood pressure|hypertension|bp|diabetes|sugar|chronic|asthma/i.test(lower)) {
    matchedServiceId = findByCategory("chronic_care");
  } else if (/lab|blood test|malaria test|test/i.test(lower)) {
    matchedServiceId = findByCategory("laboratory");
  }

  const fallbackOutpatient =
    findByCategory("outpatient") ||
    services.find((s) => facilitySupportsService(resolvedFacility, s))?.id ||
    services[0]?.id ||
    "";

  const resolvedServiceId = matchedServiceId || fallbackOutpatient;

  return {
    isUrgent,
    facilityId: resolvedFacilityId,
    serviceId: resolvedServiceId,
    scheduledDate: resolvedDate,
    reason: text.trim() || "Voice booking — listen to patient audio recording",
  };
}

export function VoiceAppointmentBooker({
  facilities,
  services,
  profiles,
  todayIso,
  onSwitchToManual,
}: {
  facilities: FacilitySummary[];
  services: ServiceCatalogueItem[];
  profiles: PatientEhrRecord[];
  todayIso: string;
  onSwitchToManual: () => void;
}) {
  const router = useRouter();
  const [speechSupported, setSpeechSupported] = useState(true);
  const [recorderSupported, setRecorderSupported] = useState(true);
  const [listening, setListening] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcript, setTranscript] = useState("");
  const [micError, setMicError] = useState<string | null>(null);
  const [showDetailsEditor, setShowDetailsEditor] = useState(false);

  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioMime, setAudioMime] = useState("audio/webm");
  const [audioDuration, setAudioDuration] = useState<number | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);

  const defaults = resolveVoiceAppointment("", facilities, services, profiles, todayIso);
  const [patientId, setPatientId] = useState(profiles[0]?.id ?? "");
  const [facilityId, setFacilityId] = useState(defaults.facilityId);
  const [serviceId, setServiceId] = useState(defaults.serviceId);
  const [scheduledDate, setScheduledDate] = useState(defaults.scheduledDate);
  const [reason, setReason] = useState("");
  const [isUrgent, setIsUrgent] = useState(false);

  const [bookPending, setBookPending] = useState(false);
  const [bookState, setBookState] = useState<AppointmentActionState>({ status: "idle" });

  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);
  const transcriptRef = useRef("");

  useEffect(() => {
    const win = window as WindowWithSpeech;
    const hasSpeech = Boolean(win.SpeechRecognition || win.webkitSpeechRecognition);
    const hasRecorder =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";

    const t1 = !hasSpeech ? window.setTimeout(() => setSpeechSupported(false), 0) : undefined;
    const t2 = !hasRecorder ? window.setTimeout(() => setRecorderSupported(false), 0) : undefined;

    return () => {
      if (t1 !== undefined) window.clearTimeout(t1);
      if (t2 !== undefined) window.clearTimeout(t2);
      if (timerRef.current) window.clearInterval(timerRef.current);
      recognitionRef.current?.stop();
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore already-stopped recorder
        }
      }
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  useEffect(() => {
    return () => {
      if (audioPreviewUrl) URL.revokeObjectURL(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  function clearAudioRecording() {
    setAudioBlob(null);
    setAudioDuration(null);
    setAudioPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }

  async function submitVoiceBooking(opts: {
    blob: Blob | null;
    mime: string;
    duration: number | null;
    spokenText: string;
    targetPatientId: string;
    targetFacilityId: string;
    targetServiceId: string;
    targetDate: string;
    targetReason: string;
  }) {
    if (!opts.targetServiceId || !opts.targetDate) {
      setBookState({
        status: "error",
        message: "No healthcare service is available right now. Please try again or contact the clinic.",
      });
      return;
    }

    setBookPending(true);
    setBookState({ status: "idle" });

    try {
      const formData = new FormData();
      formData.append("booking_channel", "patient_voice");
      if (opts.targetPatientId) formData.append("patient_id", opts.targetPatientId);
      if (opts.targetFacilityId) formData.append("facility_id", opts.targetFacilityId);
      formData.append("service_id", opts.targetServiceId);
      formData.append("scheduled_date", opts.targetDate);
      formData.append(
        "reason",
        opts.targetReason.trim() || opts.spokenText.trim() || "Voice booking — listen to patient audio recording",
      );
      formData.append("voice_transcript", opts.spokenText.trim());

      if (opts.blob) {
        const ext = extensionForMime(opts.mime);
        const file = new File([opts.blob], `voice-booking.${ext}`, { type: opts.mime });
        formData.append("voice_recording", file);
        if (opts.duration) {
          formData.append("voice_duration_seconds", String(opts.duration));
        }
      }

      const res = await fetch("/api/appointments/", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;

      if (!res.ok) {
        setBookState({ status: "error", message: firstApiError(payload, "Could not send voice booking.") });
        return;
      }

      const tokenText =
        typeof payload?.queue_token === "string" && payload.queue_token ? ` (Token: ${payload.queue_token})` : "";
      setBookState({
        status: "success",
        message: `Voice booking sent${tokenText}. Your voice recording and details are now with the clinic.`,
      });
      router.refresh();
    } catch {
      setBookState({ status: "error", message: "Unable to reach the appointment server. Please tap Send to try again." });
    } finally {
      setBookPending(false);
    }
  }

  async function startListening() {
    setMicError(null);
    setBookState({ status: "idle" });

    if (typeof window !== "undefined" && !window.isSecureContext) {
      setMicError("Microphone recording requires HTTPS or localhost.");
      return;
    }

    const win = window as WindowWithSpeech;
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    const canRecord =
      typeof navigator !== "undefined" &&
      Boolean(navigator.mediaDevices?.getUserMedia) &&
      typeof MediaRecorder !== "undefined";

    if (!canRecord && !SpeechRec) {
      setRecorderSupported(false);
      setSpeechSupported(false);
      setMicError("Voice recording is not supported in this browser. You can type your request below or switch to Book Manually.");
      return;
    }

    clearAudioRecording();
    transcriptRef.current = "";
    setTranscript("");
    setRecordingSeconds(0);
    secondsRef.current = 0;

    // 1. Start real audio capture via MediaRecorder
    if (canRecord) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;
        const mimeType = pickSupportedMimeType();
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        recorderRef.current = recorder;
        chunksRef.current = [];

        recorder.ondataavailable = (evt) => {
          if (evt.data && evt.data.size > 0) {
            chunksRef.current.push(evt.data);
          }
        };

        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          streamRef.current = null;
          if (timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          setListening(false);

          const finalMime = (recorder.mimeType || mimeType || "audio/webm").split(";")[0].trim();
          const blob = new Blob(chunksRef.current, { type: finalMime });
          const spoken = transcriptRef.current.trim();
          const detected = resolveVoiceAppointment(spoken, facilities, services, profiles, todayIso);

          setIsUrgent(detected.isUrgent);
          setFacilityId(detected.facilityId);
          setServiceId(detected.serviceId);
          setScheduledDate(detected.scheduledDate);
          setReason(detected.reason);

          if (blob.size > 0) {
            const dur = Math.max(1, secondsRef.current);
            setAudioBlob(blob);
            setAudioMime(finalMime);
            setAudioDuration(dur);
            const nextUrl = URL.createObjectURL(blob);
            setAudioPreviewUrl((prev) => {
              if (prev) URL.revokeObjectURL(prev);
              return nextUrl;
            });

            // Immediately send the voice recording + detected details without asking extra questions
            void submitVoiceBooking({
              blob,
              mime: finalMime,
              duration: dur,
              spokenText: spoken,
              targetPatientId: patientId,
              targetFacilityId: detected.facilityId,
              targetServiceId: detected.serviceId,
              targetDate: detected.scheduledDate,
              targetReason: detected.reason,
            });
          } else if (spoken) {
            void submitVoiceBooking({
              blob: null,
              mime: finalMime,
              duration: null,
              spokenText: spoken,
              targetPatientId: patientId,
              targetFacilityId: detected.facilityId,
              targetServiceId: detected.serviceId,
              targetDate: detected.scheduledDate,
              targetReason: detected.reason,
            });
          }
        };

        recorder.start(250);
        timerRef.current = window.setInterval(() => {
          secondsRef.current += 1;
          setRecordingSeconds(secondsRef.current);
          if (secondsRef.current >= 180) {
            stopListening();
          }
        }, 1000);
      } catch (err) {
        const msg =
          err instanceof DOMException && err.name === "NotAllowedError"
            ? "Microphone permission was denied. Please allow microphone access in your browser settings, or use Book Manually."
            : err instanceof DOMException && err.name === "NotFoundError"
              ? "No microphone was found on this device."
              : "Could not start the microphone. Please check permissions or switch to Book Manually.";
        setMicError(msg);
        return;
      }
    }

    // 2. Simultaneously run SpeechRecognition for live transcription (when supported)
    if (SpeechRec) {
      try {
        const rec = new SpeechRec();
        rec.lang = "en-NG";
        rec.continuous = true;
        rec.interimResults = true;

        rec.onresult = (event) => {
          let combined = "";
          for (let i = 0; i < event.results.length; i++) {
            combined += event.results[i][0].transcript + " ";
          }
          const cleaned = combined.trim();
          transcriptRef.current = cleaned;
          setTranscript(cleaned);
        };

        rec.onerror = (event) => {
          if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            if (!canRecord) {
              setMicError(
                "Microphone permission was denied. Please allow microphone access in your browser settings, or use Book Manually.",
              );
            }
          } else if (event.error !== "no-speech" && event.error !== "aborted" && !canRecord) {
            setMicError(`Voice recognition could not complete (${event.error}). Please try again or type below.`);
          }
        };

        rec.onend = () => {
          if (!canRecord) {
            setListening(false);
            const spoken = transcriptRef.current.trim();
            if (spoken) {
              const detected = resolveVoiceAppointment(spoken, facilities, services, profiles, todayIso);
              setIsUrgent(detected.isUrgent);
              setFacilityId(detected.facilityId);
              setServiceId(detected.serviceId);
              setScheduledDate(detected.scheduledDate);
              setReason(detected.reason);
              void submitVoiceBooking({
                blob: null,
                mime: "audio/webm",
                duration: null,
                spokenText: spoken,
                targetPatientId: patientId,
                targetFacilityId: detected.facilityId,
                targetServiceId: detected.serviceId,
                targetDate: detected.scheduledDate,
                targetReason: detected.reason,
              });
            }
          }
        };

        recognitionRef.current = rec;
        rec.start();
      } catch {
        // Non-fatal if MediaRecorder is still capturing audio
      }
    }

    setListening(true);
  }

  function stopListening() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignore already-stopped recognition
      }
    }
    if (recorderRef.current && recorderRef.current.state === "recording") {
      try {
        recorderRef.current.requestData();
      } catch {
        // Not supported on all browsers
      }
      recorderRef.current.stop();
    } else {
      setListening(false);
      if (timerRef.current) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    }
  }

  async function handleManualResend(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (bookPending) return;
    await submitVoiceBooking({
      blob: audioBlob,
      mime: audioMime,
      duration: audioDuration,
      spokenText: transcript,
      targetPatientId: patientId,
      targetFacilityId: facilityId,
      targetServiceId: serviceId,
      targetDate: scheduledDate,
      targetReason: reason,
    });
  }

  const selectedFacilityName = facilities.find((f) => f.id === facilityId)?.name ?? "Primary Health Centre";
  const selectedServiceName = services.find((s) => s.id === serviceId)?.name ?? "Outpatient Care";

  return (
    <div className="space-y-5">
      <ActionToastFeedback state={bookState} successTitle="Voice Appointment Booked" />

      {/* Microphone Interface */}
      <div className="flex flex-col items-center rounded-3xl border border-line bg-warm/70 px-5 py-7 text-center sm:px-8">
        <button
          type="button"
          onClick={listening ? stopListening : startListening}
          disabled={bookPending}
          aria-label={listening ? "Stop and send voice booking" : "Tap to speak your appointment request"}
          className={`flex size-28 cursor-pointer items-center justify-center rounded-full shadow-lift transition-all duration-200 active:scale-95 disabled:opacity-60 sm:size-32 ${
            listening
              ? "animate-pulse bg-rose-600 text-white ring-8 ring-rose-200"
              : "bg-berry text-white hover:bg-berry-dark"
          }`}
        >
          {bookPending ? (
            <Loader2 className="size-12 animate-spin" />
          ) : listening ? (
            <MicOff className="size-12" />
          ) : (
            <Mic className="size-12" />
          )}
        </button>

        <h3 className="mt-5 text-xl font-extrabold text-ink">
          {bookPending
            ? "Sending Your Voice Booking…"
            : listening
              ? `Recording… ${formatDuration(recordingSeconds)} (Tap to Stop & Send)`
              : "Tap the Microphone & Speak in Any Language"}
        </h3>
        <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
          Speak naturally in Ebira, Pidgin, English, or any language you prefer. As soon as you tap stop, your voice
          recording will be sent automatically — no extra questions needed.
        </p>

        {!recorderSupported && (
          <div className="mt-4 max-w-md rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
            Audio recording is not supported in this browser. You can type what you would like to say below, or{" "}
            <button type="button" onClick={onSwitchToManual} className="underline">
              switch to Book Manually
            </button>
            .
          </div>
        )}

        {recorderSupported && !speechSupported && (
          <div className="mt-4 max-w-md rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-950">
            Your voice recording will be sent directly to the clinic even if automatic transcription is unavailable on
            this browser.
          </div>
        )}

        {micError && (
          <div
            role="alert"
            className="mt-4 max-w-md rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-semibold text-rose-900"
          >
            {micError}
          </div>
        )}

        {bookState.message && (
          <div
            role="status"
            className={`mt-4 w-full max-w-md rounded-2xl border px-4 py-3 text-sm font-semibold ${
              bookState.status === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <div className="flex items-center justify-center gap-2">
              {bookState.status === "success" && <CheckCircle2 className="size-5 shrink-0 text-emerald-600" />}
              <span>{bookState.message}</span>
            </div>
            {bookState.status === "success" && (
              <p className="mt-1.5 text-xs font-medium text-emerald-800">
                Detected: {selectedServiceName} · {selectedFacilityName} · {scheduledDate}
              </p>
            )}
          </div>
        )}

        {audioPreviewUrl && (
          <div className="mt-5 w-full max-w-md rounded-2xl border border-berry/25 bg-white p-4 text-left shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-berry">
                <Volume2 className="size-4" aria-hidden="true" />
                Recorded Voice Note
                {audioDuration ? ` (${formatDuration(audioDuration)})` : ""}
              </span>
              <button
                type="button"
                onClick={clearAudioRecording}
                className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold text-muted hover:bg-soft hover:text-rose-700"
              >
                <Trash2 className="size-3.5" />
                Clear
              </button>
            </div>
            <audio controls src={audioPreviewUrl} className="mt-2.5 w-full" />

            {bookState.status === "error" && (
              <button
                type="button"
                disabled={bookPending}
                onClick={() =>
                  void submitVoiceBooking({
                    blob: audioBlob,
                    mime: audioMime,
                    duration: audioDuration,
                    spokenText: transcript,
                    targetPatientId: patientId,
                    targetFacilityId: facilityId,
                    targetServiceId: serviceId,
                    targetDate: scheduledDate,
                    targetReason: reason,
                  })
                }
                className="mt-3 inline-flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-berry px-4 text-sm font-bold text-white hover:bg-berry-dark disabled:opacity-60"
              >
                <CalendarPlus className="size-4" />
                {bookPending ? "Sending…" : "Retry Send Voice Booking"}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Emergency Warning (Never auto-diagnoses) */}
      {isUrgent && (
        <div
          role="alert"
          className="rounded-2xl border-2 border-rose-500 bg-rose-50 p-5 text-rose-950 shadow-soft"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 size-6 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="space-y-2">
              <h4 className="text-base font-extrabold text-rose-900">
                Urgent Symptoms Detected — Do Not Wait for a Routine Appointment
              </h4>
              <p className="text-sm leading-relaxed">
                If you or someone with you is having severe pain, heavy bleeding, trouble breathing, chest pain, or
                fainting, please seek immediate medical care right away at the nearest Primary Healthcare Centre or{" "}
                <strong>Reference Hospital, Okene</strong>.
              </p>
              <a
                href={`tel:${siteConfig.contact.emergencyPhone}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-bold text-white hover:bg-rose-700"
              >
                <PhoneCall className="size-4" aria-hidden="true" />
                Call Emergency ({siteConfig.contact.emergencyPhone})
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Live / Optional Transcription Display */}
      {transcript && (
        <div className="rounded-2xl border border-line bg-white p-4">
          <p className="inline-flex items-center gap-1.5 text-xs font-bold text-ink">
            <Edit3 className="size-3.5 text-berry" aria-hidden="true" />
            Detected Speech Transcription
          </p>
          <p className="mt-1.5 rounded-xl bg-warm p-3 text-sm text-ink">{transcript}</p>
        </div>
      )}

      {/* Optional Override for Caregivers / Literate Users */}
      <div className="rounded-2xl border border-line bg-white/70">
        <button
          type="button"
          onClick={() => setShowDetailsEditor((v) => !v)}
          className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-xs font-bold text-muted hover:text-berry"
        >
          <span>Optional: Adjust Clinic, Service, Date, or Type Message</span>
          {showDetailsEditor ? <ChevronUp className="size-4" /> : <ChevronDown className="size-4" />}
        </button>

        {showDetailsEditor && (
          <form onSubmit={handleManualResend} className="space-y-4 border-t border-line p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {profiles.length > 0 && (
                <div>
                  <label className="block text-xs font-bold text-ink">Who is this visit for?</label>
                  <select
                    name="patient_id"
                    value={patientId}
                    onChange={(e) => setPatientId(e.target.value)}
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
                <label className="block text-xs font-bold text-ink">Health Centre</label>
                <select
                  name="facility_id"
                  value={facilityId}
                  onChange={(e) => setFacilityId(e.target.value)}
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
                <label className="block text-xs font-bold text-ink">Service Needed</label>
                <select
                  name="service_id"
                  value={serviceId}
                  onChange={(e) => setServiceId(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
                >
                  {services.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-ink">Appointment Date</label>
                <input
                  type="date"
                  name="scheduled_date"
                  min={todayIso}
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-line bg-warm px-3 text-sm text-ink"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-ink">Transcription / Note</label>
                <textarea
                  rows={2}
                  value={transcript}
                  onChange={(e) => {
                    setTranscript(e.target.value);
                    setReason(e.target.value);
                  }}
                  placeholder="Optional text note..."
                  className="mt-1 w-full rounded-xl border border-line bg-warm p-3 text-sm text-ink"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={onSwitchToManual}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-line bg-white px-4 text-xs font-bold text-ink hover:bg-soft"
              >
                Switch to Manual Form
              </button>
              <button
                type="submit"
                disabled={bookPending}
                className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-berry px-5 text-xs font-bold text-white shadow-soft hover:bg-berry-dark disabled:opacity-60"
              >
                <CalendarPlus className="size-4" />
                {bookPending ? "Sending…" : "Send Appointment"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
