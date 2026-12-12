"use client";

import { useEffect, useRef, useState } from "react";
import { Loader2, Mic, Pause, Play, SendHorizontal, Square, Trash2 } from "lucide-react";

type VoiceNoteRecorderProps = {
  onSendVoiceNote: (blob: Blob, durationSeconds: number, mimeType: string) => Promise<void>;
  onCancel: () => void;
  disabled?: boolean;
};

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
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

export function VoiceNoteRecorder({ onSendVoiceNote, onCancel, disabled }: VoiceNoteRecorderProps) {
  const [stage, setStage] = useState<"requesting" | "recording" | "preview" | "error">("requesting");
  const [errorMsg, setErrorMsg] = useState("");
  const [seconds, setSeconds] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [sending, setSending] = useState(false);

  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const secondsRef = useRef(0);
  const blobRef = useRef<Blob | null>(null);
  const mimeRef = useRef<string>("audio/webm");
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const cancelledRef = useRef(false);

  useEffect(() => {
    cancelledRef.current = false;

    async function startRecording() {
      if (typeof window !== "undefined" && !window.isSecureContext) {
        setErrorMsg("Microphone recording requires HTTPS or localhost.");
        setStage("error");
        return;
      }
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        setErrorMsg("Voice recording is not supported on this browser.");
        setStage("error");
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelledRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        const mimeType = pickSupportedMimeType();
        mimeRef.current = mimeType || "audio/webm";
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        recorderRef.current = recorder;
        chunksRef.current = [];
        secondsRef.current = 0;

        recorder.ondataavailable = (evt) => {
          if (evt.data && evt.data.size > 0) {
            chunksRef.current.push(evt.data);
          }
        };

        recorder.onerror = () => {
          stream.getTracks().forEach((t) => t.stop());
          if (timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          if (!cancelledRef.current) {
            setErrorMsg("Recording failed. Please check your microphone and try again.");
            setStage("error");
          }
        };

        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          if (timerRef.current) {
            window.clearInterval(timerRef.current);
            timerRef.current = null;
          }
          if (cancelledRef.current) return;
          const finalMime = recorder.mimeType || mimeRef.current || "audio/webm";
          mimeRef.current = finalMime;
          const blob = new Blob(chunksRef.current, { type: finalMime });
          if (blob.size === 0) {
            setErrorMsg("No audio was captured. Please speak closer to the microphone and try again.");
            setStage("error");
            return;
          }
          blobRef.current = blob;
          const nextUrl = URL.createObjectURL(blob);
          setAudioUrl((prev) => {
            if (prev) URL.revokeObjectURL(prev);
            return nextUrl;
          });
          setStage("preview");
        };

        recorder.start(250);
        setStage("recording");
        timerRef.current = window.setInterval(() => {
          secondsRef.current += 1;
          setSeconds(secondsRef.current);
          if (secondsRef.current >= 300) {
            recorder.stop();
          }
        }, 1000);
      } catch (err) {
        if (cancelledRef.current) return;
        const msg =
          err instanceof DOMException && err.name === "NotAllowedError"
            ? "Microphone permission was denied. Please allow microphone access in your browser settings."
            : err instanceof DOMException && err.name === "NotFoundError"
              ? "No microphone was found on this device."
              : "Could not access your microphone. Please check your device.";
        setErrorMsg(msg);
        setStage("error");
      }
    }

    void startRecording();

    return () => {
      cancelledRef.current = true;
      if (timerRef.current) window.clearInterval(timerRef.current);
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignore already-stopped recorder
        }
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);

  function handleStop() {
    if (recorderRef.current && recorderRef.current.state === "recording") {
      try {
        recorderRef.current.requestData();
      } catch {
        // Not supported on all browsers
      }
      recorderRef.current.stop();
    }
  }

  function handleDiscard() {
    if (audioElRef.current) {
      audioElRef.current.pause();
    }
    onCancel();
  }

  function togglePlay() {
    const el = audioElRef.current;
    if (!el) return;
    if (isPlaying) {
      el.pause();
      setIsPlaying(false);
    } else {
      void el.play();
      setIsPlaying(true);
    }
  }

  async function handleSend() {
    if (!blobRef.current || sending) return;
    setSending(true);
    try {
      await onSendVoiceNote(blobRef.current, Math.max(1, secondsRef.current), mimeRef.current);
    } finally {
      setSending(false);
    }
  }

  if (stage === "error") {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800">
        <span>{errorMsg}</span>
        <button
          type="button"
          onClick={onCancel}
          className="shrink-0 cursor-pointer rounded-full bg-white px-3 py-1 font-semibold text-rose-700 hover:bg-rose-100"
        >
          Close
        </button>
      </div>
    );
  }

  if (stage === "requesting") {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-soft px-4 py-2.5 text-xs text-muted">
        <span className="inline-flex items-center gap-2">
          <Loader2 className="size-4 animate-spin text-berry" />
          Requesting microphone access…
        </span>
        <button type="button" onClick={onCancel} className="cursor-pointer font-semibold text-berry">
          Cancel
        </button>
      </div>
    );
  }

  if (stage === "recording") {
    return (
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50/90 px-3.5 py-2">
        <div className="flex items-center gap-2.5">
          <span className="inline-flex size-8 items-center justify-center rounded-full bg-rose-600 text-white animate-pulse">
            <Mic className="size-4" />
          </span>
          <div>
            <p className="text-xs font-bold text-rose-900">Recording voice note…</p>
            <div className="mt-0.5 flex items-center gap-1.5">
              <span className="font-mono text-[11px] font-semibold text-rose-700 tabular-nums">
                {formatDuration(seconds)}
              </span>
              <span className="flex items-end gap-0.5 h-3" aria-hidden="true">
                <span className="w-0.5 h-2 rounded-full bg-rose-500 animate-bounce" />
                <span className="w-0.5 h-3 rounded-full bg-rose-600 animate-bounce [animation-delay:120ms]" />
                <span className="w-0.5 h-1.5 rounded-full bg-rose-500 animate-bounce [animation-delay:240ms]" />
                <span className="w-0.5 h-2.5 rounded-full bg-rose-600 animate-bounce [animation-delay:360ms]" />
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDiscard}
            aria-label="Cancel recording"
            className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-white text-muted hover:text-rose-700"
          >
            <Trash2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={handleStop}
            aria-label="Stop recording"
            className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white hover:bg-berry-dark"
          >
            <Square className="size-3.5 fill-current" />
            <span>Stop</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-between gap-2 rounded-2xl border border-berry/25 bg-soft px-3.5 py-2">
      <audio
        ref={audioElRef}
        src={audioUrl ?? undefined}
        onEnded={() => setIsPlaying(false)}
        className="hidden"
      />
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={togglePlay}
          aria-label={isPlaying ? "Pause voice note preview" : "Play voice note preview"}
          className="inline-flex size-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-berry text-white hover:bg-berry-dark"
        >
          {isPlaying ? <Pause className="size-4" /> : <Play className="size-4 ml-0.5" />}
        </button>
        <div className="min-w-0">
          <p className="truncate text-xs font-bold text-ink">Voice note ready</p>
          <p className="font-mono text-[11px] text-muted tabular-nums">{formatDuration(seconds)}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={handleDiscard}
          disabled={sending}
          aria-label="Delete voice note"
          className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full bg-white text-muted hover:text-rose-700 disabled:opacity-50"
        >
          <Trash2 className="size-4" />
        </button>
        <button
          type="button"
          onClick={handleSend}
          disabled={sending || disabled}
          aria-label="Send voice note"
          className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full bg-berry px-4 text-xs font-bold text-white hover:bg-berry-dark disabled:opacity-60"
        >
          {sending ? <Loader2 className="size-4 animate-spin" /> : <SendHorizontal className="size-4" />}
          <span>{sending ? "Sending…" : "Send"}</span>
        </button>
      </div>
    </div>
  );
}
