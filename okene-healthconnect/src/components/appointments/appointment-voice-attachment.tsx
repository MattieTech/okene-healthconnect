"use client";

import { MessageSquareQuote } from "lucide-react";
import type { AppointmentItem } from "@/lib/appointments/types";
import { VoiceAudioPlayer } from "@/components/appointments/voice-audio-player";

export function AppointmentVoiceAttachment({ apt }: { apt: AppointmentItem }) {
  const transcript = (apt.voice_transcript || "").trim();
  const isFallbackPlaceholder =
    transcript.toLowerCase() === "voice booking — listen to patient audio recording";
  const displayTranscript = isFallbackPlaceholder ? "" : transcript;

  if (!apt.has_voice_recording && !displayTranscript) return null;

  return (
    <div className="mt-3 space-y-2.5">
      {apt.has_voice_recording && (
        <VoiceAudioPlayer
          src={`/api/appointments/${encodeURIComponent(apt.id)}/voice-recording`}
          durationSeconds={apt.voice_duration_seconds}
          mimeType={apt.voice_recording_mime || "audio/webm"}
          label="Patient Voice Booking"
          subtitle={apt.patient_name ? `Recorded by ${apt.patient_name}` : undefined}
        />
      )}

      {displayTranscript && (
        <div className="rounded-xl border border-line/80 bg-warm/80 px-3 py-2.5 text-xs leading-relaxed text-ink">
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-muted">
            <MessageSquareQuote className="size-3.5 text-berry" aria-hidden="true" />
            Voice Transcription
          </p>
          <p className="mt-1 text-xs text-ink">{displayTranscript}</p>
        </div>
      )}
    </div>
  );
}
