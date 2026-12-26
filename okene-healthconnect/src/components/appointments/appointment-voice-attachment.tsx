"use client";

import { Mic } from "lucide-react";
import type { AppointmentItem } from "@/lib/appointments/types";

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

export function AppointmentVoiceAttachment({ apt }: { apt: AppointmentItem }) {
  const transcript = (apt.voice_transcript || "").trim();
  if (!apt.has_voice_recording && !transcript) return null;

  return (
    <div className="mt-3 rounded-xl border border-berry/20 bg-white/90 p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-bold text-berry">
          <Mic className="size-3.5" aria-hidden="true" />
          Patient Voice Booking
          {apt.voice_duration_seconds ? ` (${formatDuration(apt.voice_duration_seconds)})` : ""}
        </span>
      </div>

      {apt.has_voice_recording && (
        <audio
          controls
          preload="none"
          src={`/api/appointments/${encodeURIComponent(apt.id)}/voice-recording/`}
          className="mt-2 h-9 w-full"
        />
      )}

      {transcript && (
        <p className="mt-2 rounded-lg bg-warm px-2.5 py-2 text-xs leading-relaxed text-ink">
          <span className="font-semibold text-muted">Transcription: </span>
          {transcript}
        </p>
      )}
    </div>
  );
}
