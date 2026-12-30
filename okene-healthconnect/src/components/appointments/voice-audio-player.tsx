"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { AlertCircle, Loader2, Mic, Pause, Play, RotateCcw, Volume2 } from "lucide-react";

const BAR_COUNT = 44;
const PLAYBACK_RATES = [1, 1.25, 1.5, 2] as const;
const GLOBAL_PLAY_EVENT = "ohc-voice-player-play";

function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const rounded = Math.floor(seconds);
  const mins = Math.floor(rounded / 60);
  const secs = rounded % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

/** Deterministic subtle placeholder waveform before audio is decoded. */
function buildPlaceholderBars(seedStr: string, count = BAR_COUNT): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i++) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const bars: number[] = [];
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const envelope = Math.sin(t * Math.PI) * 0.65 + 0.35;
    hash ^= hash << 13;
    hash ^= hash >>> 17;
    hash ^= hash << 5;
    const rand = ((hash >>> 0) % 100) / 100;
    const val = Math.max(0.18, Math.min(0.92, (0.28 + rand * 0.62) * envelope));
    bars.push(val);
  }
  return bars;
}

/** Extract normalized RMS waveform peaks and exact duration via Web Audio API. */
async function decodeWaveformFromBuffer(
  arrayBuffer: ArrayBuffer,
  barCount = BAR_COUNT,
): Promise<{ peaks: number[]; duration: number | null }> {
  const AudioCtx =
    typeof window !== "undefined"
      ? window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      : undefined;
  if (!AudioCtx) return { peaks: [], duration: null };

  const ctx = new AudioCtx();
  try {
    const audioBuffer = await ctx.decodeAudioData(arrayBuffer.slice(0));
    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;
    if (totalSamples === 0) {
      return { peaks: [], duration: Number.isFinite(audioBuffer.duration) ? audioBuffer.duration : null };
    }

    const blockSize = Math.max(1, Math.floor(totalSamples / barCount));
    const rawPeaks: number[] = [];
    let maxPeak = 0.001;

    for (let i = 0; i < barCount; i++) {
      const start = i * blockSize;
      const end = Math.min(totalSamples, start + blockSize);
      let sumSquares = 0;
      for (let j = start; j < end; j++) {
        const s = channelData[j];
        sumSquares += s * s;
      }
      const rms = Math.sqrt(sumSquares / Math.max(1, end - start));
      rawPeaks.push(rms);
      if (rms > maxPeak) maxPeak = rms;
    }

    const peaks = rawPeaks.map((p) => {
      const normalized = p / maxPeak;
      // Gentle gamma curve so quiet speech remains clearly visible
      return Math.max(0.14, Math.min(1, Math.pow(normalized, 0.72)));
    });

    const duration =
      Number.isFinite(audioBuffer.duration) && audioBuffer.duration > 0 ? audioBuffer.duration : null;
    return { peaks, duration };
  } catch {
    return { peaks: [], duration: null };
  } finally {
    void ctx.close().catch(() => {});
  }
}

export type VoiceAudioPlayerProps = {
  /** Authenticated API URL or local blob: URL */
  src: string;
  /** Persisted fallback duration in seconds (from DB or recorder timer) */
  durationSeconds?: number | null;
  /** Header label (e.g. "Patient Voice Booking" or "Recorded Voice Note") */
  label?: string;
  /** Optional subtitle or metadata badge */
  subtitle?: string;
  /** Optional MIME type hint */
  mimeType?: string;
  /** Optional compact styling for tighter cards */
  compact?: boolean;
  /** Optional right-side header slot (e.g. Clear button in recorder) */
  headerAction?: React.ReactNode;
};

function setMediaCurrentTime(el: HTMLAudioElement, time: number) {
  try {
    el.currentTime = time;
  } catch {
    // Ignore seek errors on unready media
  }
}

function setMediaPlaybackRate(el: HTMLAudioElement, rate: number) {
  el.playbackRate = rate;
}

export function VoiceAudioPlayer(props: VoiceAudioPlayerProps) {
  return <VoiceAudioPlayerInner key={props.src} {...props} />;
}

function VoiceAudioPlayerInner({
  src,
  durationSeconds,
  label = "Patient Voice Recording",
  subtitle,
  mimeType,
  compact = false,
  headerAction,
}: VoiceAudioPlayerProps) {
  const playerId = useId();
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const objectUrlRef = useRef<string | null>(null);
  const loadedSrcRef = useRef<string | null>(null);
  const rafRef = useRef<number | null>(null);
  const draggingRef = useRef(false);

  const placeholderBars = useMemo(() => buildPlaceholderBars(src || playerId), [src, playerId]);

  const [bars, setBars] = useState<number[]>(placeholderBars);
  const [hasRealWaveform, setHasRealWaveform] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "playing" | "paused" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState<number>(
    durationSeconds && durationSeconds > 0 ? durationSeconds : 0,
  );
  const [playbackRateIdx, setPlaybackRateIdx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const playbackRate = PLAYBACK_RATES[playbackRateIdx];

  // Decode local blob: URLs eagerly so the patient sees their real waveform immediately
  useEffect(() => {
    if (!src.startsWith("blob:")) return;
    let cancelled = false;
    void fetch(src)
      .then((r) => r.arrayBuffer())
      .then((buf) => decodeWaveformFromBuffer(buf))
      .then(({ peaks, duration: decodedDur }) => {
        if (cancelled) return;
        if (peaks.length > 0) {
          setBars(peaks);
          setHasRealWaveform(true);
        }
        if (decodedDur && decodedDur > 0) {
          setDuration(decodedDur);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [src]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
        objectUrlRef.current = null;
      }
    };
  }, []);

  // Pause this player if another VoiceAudioPlayer starts playing
  useEffect(() => {
    function handleOtherPlay(ev: Event) {
      const custom = ev as CustomEvent<string>;
      if (custom.detail !== playerId && audioRef.current && !audioRef.current.paused) {
        audioRef.current.pause();
        setStatus("paused");
      }
    }
    window.addEventListener(GLOBAL_PLAY_EVENT, handleOtherPlay);
    return () => window.removeEventListener(GLOBAL_PLAY_EVENT, handleOtherPlay);
  }, [playerId]);

  // Smooth progress updates while playing
  useEffect(() => {
    if (status !== "playing") {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      return;
    }

    const tick = () => {
      const el = audioRef.current;
      if (el && !draggingRef.current) {
        setCurrentTime(el.currentTime);
        if (Number.isFinite(el.duration) && el.duration > 0) {
          setDuration((prev) => (Math.abs(prev - el.duration) > 0.25 ? el.duration : prev));
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [status]);

  const ensureAudioLoaded = useCallback(async (): Promise<HTMLAudioElement | null> => {
    const el = audioRef.current;
    if (!el) return null;

    if (loadedSrcRef.current === src && el.src) {
      return el;
    }

    setStatus("loading");
    setErrorMessage(null);

    try {
      let playableUrl = src;

      if (!src.startsWith("blob:")) {
        const res = await fetch(src, {
          method: "GET",
          credentials: "same-origin",
          cache: "no-store",
        });

        if (!res.ok) {
          let detail = "Unable to load voice recording.";
          if (res.status === 401) {
            detail = "Session expired. Refresh the page and sign in again to listen.";
          } else if (res.status === 403) {
            detail = "You do not have permission to play this voice recording.";
          } else if (res.status === 404) {
            detail = "Voice recording file could not be found.";
          } else {
            try {
              const payload = (await res.json()) as { detail?: string };
              if (payload?.detail) detail = payload.detail;
            } catch {
              // Keep default message
            }
          }
          setErrorMessage(detail);
          setStatus("error");
          return null;
        }

        const buffer = await res.arrayBuffer();
        if (buffer.byteLength === 0) {
          setErrorMessage("Voice recording is empty and cannot be played.");
          setStatus("error");
          return null;
        }

        const responseMime =
          (res.headers.get("content-type") || mimeType || "audio/webm").split(";")[0].trim() || "audio/webm";
        const blob = new Blob([buffer], { type: responseMime });
        const blobUrl = URL.createObjectURL(blob);

        if (objectUrlRef.current) {
          URL.revokeObjectURL(objectUrlRef.current);
        }
        objectUrlRef.current = blobUrl;
        playableUrl = blobUrl;

        // Decode real waveform & exact duration in parallel (solves Chrome WebM Infinity duration)
        void decodeWaveformFromBuffer(buffer).then(({ peaks, duration: decodedDur }) => {
          if (peaks.length > 0) {
            setBars(peaks);
            setHasRealWaveform(true);
          }
          if (decodedDur && decodedDur > 0) {
            setDuration(decodedDur);
          }
        });
      }

      await new Promise<void>((resolve, reject) => {
        const onReady = () => {
          cleanup();
          resolve();
        };
        const onErr = () => {
          cleanup();
          reject(new Error("Audio format could not be decoded by this browser."));
        };
        const cleanup = () => {
          el.removeEventListener("canplay", onReady);
          el.removeEventListener("loadedmetadata", onReady);
          el.removeEventListener("error", onErr);
        };
        el.addEventListener("canplay", onReady, { once: true });
        el.addEventListener("loadedmetadata", onReady, { once: true });
        el.addEventListener("error", onErr, { once: true });
        el.src = playableUrl;
        el.playbackRate = playbackRate;
        el.load();
      });

      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
      loadedSrcRef.current = src;
      return el;
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : "Unable to play this voice recording. Please try again.";
      setErrorMessage(msg);
      setStatus("error");
      return null;
    }
  }, [src, mimeType, playbackRate]);

  const togglePlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el) return;

    if (status === "playing") {
      el.pause();
      setStatus("paused");
      return;
    }

    const readyEl = await ensureAudioLoaded();
    if (!readyEl) return;

    try {
      window.dispatchEvent(new CustomEvent(GLOBAL_PLAY_EVENT, { detail: playerId }));
      if (duration > 0 && readyEl.currentTime >= duration - 0.05) {
        setMediaCurrentTime(readyEl, 0);
        setCurrentTime(0);
      }
      setMediaPlaybackRate(readyEl, playbackRate);
      await readyEl.play();
      setStatus("playing");
    } catch {
      setErrorMessage("Playback was blocked or failed. Tap play to retry.");
      setStatus("error");
    }
  }, [status, ensureAudioLoaded, playerId, duration, playbackRate]);

  const seekToFraction = useCallback(
    async (fraction: number) => {
      const clamped = Math.max(0, Math.min(1, fraction));
      const el = loadedSrcRef.current === src ? audioRef.current : await ensureAudioLoaded();
      if (!el) return;

      const effectiveDuration =
        Number.isFinite(el.duration) && el.duration > 0 ? el.duration : duration;
      if (effectiveDuration <= 0) return;

      const nextTime = clamped * effectiveDuration;
      setMediaCurrentTime(el, nextTime);
      setCurrentTime(nextTime);
    },
    [src, duration, ensureAudioLoaded],
  );

  const fractionFromPointer = useCallback((clientX: number): number => {
    const track = trackRef.current;
    if (!track) return 0;
    const rect = track.getBoundingClientRect();
    if (rect.width <= 0) return 0;
    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (status === "loading") return;
    e.preventDefault();
    draggingRef.current = true;
    setIsDragging(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    const frac = fractionFromPointer(e.clientX);
    if (duration > 0) setCurrentTime(frac * duration);
    void seekToFraction(frac);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    const frac = fractionFromPointer(e.clientX);
    if (duration > 0) {
      const nextTime = frac * duration;
      setCurrentTime(nextTime);
      if (audioRef.current && loadedSrcRef.current === src) {
        setMediaCurrentTime(audioRef.current, nextTime);
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    draggingRef.current = false;
    setIsDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const frac = fractionFromPointer(e.clientX);
    void seekToFraction(frac);
  };

  const handleSliderKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (duration <= 0) return;
    const step = 5 / duration;
    const currentFrac = currentTime / duration;
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      void seekToFraction(currentFrac + step);
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      void seekToFraction(currentFrac - step);
    } else if (e.key === "Home") {
      e.preventDefault();
      void seekToFraction(0);
    } else if (e.key === "End") {
      e.preventDefault();
      void seekToFraction(1);
    } else if (e.key === " " || e.key === "Enter") {
      e.preventDefault();
      void togglePlay();
    }
  };

  const cyclePlaybackRate = () => {
    const nextIdx = (playbackRateIdx + 1) % PLAYBACK_RATES.length;
    setPlaybackRateIdx(nextIdx);
    if (audioRef.current) {
      setMediaPlaybackRate(audioRef.current, PLAYBACK_RATES[nextIdx]);
    }
  };

  const handleRetry = () => {
    loadedSrcRef.current = null;
    setErrorMessage(null);
    setStatus("idle");
    void togglePlay();
  };

  const progress = duration > 0 ? Math.max(0, Math.min(1, currentTime / duration)) : 0;
  const progressPercent = Math.round(progress * 100);

  return (
    <div
      className={`rounded-2xl border transition-all duration-200 ${
        status === "playing"
          ? "border-berry/35 bg-white shadow-soft ring-1 ring-berry/10"
          : status === "error"
            ? "border-rose-200 bg-rose-50/50"
            : "border-line bg-white/95 shadow-xs hover:border-berry/25"
      } ${compact ? "p-3" : "p-3.5 sm:p-4"}`}
    >
      {/* Hidden native audio element controlled by our custom accessible UI */}
      <audio
        ref={audioRef}
        preload="none"
        playsInline
        onLoadedMetadata={(e) => {
          const d = e.currentTarget.duration;
          if (Number.isFinite(d) && d > 0) setDuration(d);
        }}
        onEnded={() => {
          setStatus("paused");
          setCurrentTime(0);
          if (audioRef.current) {
            try {
              audioRef.current.currentTime = 0;
            } catch {
              // Ignore
            }
          }
        }}
        onError={() => {
          if (loadedSrcRef.current === src) {
            setErrorMessage("Audio playback failed. Tap retry to reload the recording.");
            setStatus("error");
          }
        }}
        className="hidden"
      />

      {/* Top Row: Title, Status Pill, Speed Toggle / Action */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span
            className={`inline-flex size-6 shrink-0 items-center justify-center rounded-lg ${
              status === "playing" ? "bg-berry text-white" : "bg-blush text-berry"
            }`}
          >
            {status === "playing" ? (
              <Volume2 className="size-3.5" aria-hidden="true" />
            ) : (
              <Mic className="size-3.5" aria-hidden="true" />
            )}
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-ink">{label}</p>
            {subtitle && <p className="truncate text-[11px] text-muted">{subtitle}</p>}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {status === "playing" && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-2.5 py-0.5 text-[10px] font-bold text-berry">
              <span className="size-1.5 animate-pulse rounded-full bg-berry" />
              Playing
            </span>
          )}
          {status === "loading" && (
            <span className="inline-flex items-center gap-1 rounded-full bg-soft px-2.5 py-0.5 text-[10px] font-semibold text-muted">
              Loading…
            </span>
          )}
          {status === "paused" && currentTime > 0 && (
            <span className="inline-flex items-center rounded-full bg-soft px-2.5 py-0.5 text-[10px] font-semibold text-muted">
              Paused
            </span>
          )}

          <button
            type="button"
            onClick={cyclePlaybackRate}
            aria-label={`Playback speed ${playbackRate}x. Click to change speed.`}
            className="inline-flex h-6 cursor-pointer items-center rounded-full border border-line bg-warm px-2 font-mono text-[10px] font-bold text-ink transition-colors hover:border-berry/35 hover:text-berry"
          >
            {playbackRate}×
          </button>

          {headerAction}
        </div>
      </div>

      {/* Main Player Controls: Play/Pause Button + Interactive Waveform + Time */}
      <div className="mt-3 flex items-center gap-3">
        <button
          type="button"
          onClick={() => void togglePlay()}
          disabled={status === "loading"}
          aria-label={
            status === "loading"
              ? "Loading voice recording"
              : status === "playing"
                ? "Pause voice recording"
                : "Play voice recording"
          }
          className={`relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full transition-all duration-150 active:scale-95 disabled:cursor-wait disabled:opacity-75 ${
            status === "playing"
              ? "bg-berry text-white shadow-soft ring-4 ring-blush"
              : "bg-berry text-white shadow-xs hover:bg-berry-dark"
          }`}
        >
          {status === "loading" ? (
            <Loader2 className="size-5 animate-spin" aria-hidden="true" />
          ) : status === "playing" ? (
            <Pause className="size-4 fill-current" aria-hidden="true" />
          ) : (
            <Play className="ml-0.5 size-4 fill-current" aria-hidden="true" />
          )}
        </button>

        {/* Interactive Waveform & Draggable Scrubber */}
        <div className="min-w-0 flex-1">
          <div
            ref={trackRef}
            role="slider"
            tabIndex={0}
            aria-label="Audio playback progress"
            aria-valuemin={0}
            aria-valuemax={Math.max(1, Math.round(duration))}
            aria-valuenow={Math.round(currentTime)}
            aria-valuetext={`${formatTime(currentTime)} of ${formatTime(duration)}`}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onKeyDown={handleSliderKeyDown}
            className="group relative flex h-10 cursor-pointer touch-none items-center gap-[2px] rounded-xl bg-warm/80 px-2 py-1.5 select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-berry/40 sm:gap-[3px]"
          >
            {bars.map((height, idx) => {
              const barFraction = (idx + 0.5) / bars.length;
              const isPlayed = barFraction <= progress;
              const pct = Math.max(16, Math.round(height * 100));
              return (
                <span
                  key={idx}
                  style={{ height: `${pct}%` }}
                  className={`flex-1 rounded-full transition-colors duration-100 ${
                    isPlayed
                      ? "bg-berry"
                      : hasRealWaveform
                        ? "bg-line group-hover:bg-accent/40"
                        : "bg-line/85 group-hover:bg-accent/35"
                  }`}
                />
              );
            })}

            {/* Draggable Playhead Thumb */}
            <span
              aria-hidden="true"
              style={{ left: `calc(${progressPercent}% )` }}
              className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-berry shadow-sm transition-transform duration-100 ${
                isDragging || status === "playing"
                  ? "size-3.5 scale-105 opacity-100"
                  : "size-3 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100"
              }`}
            />
          </div>

          {/* Time & Metadata Footer */}
          <div className="mt-1.5 flex items-center justify-between px-0.5 text-[11px] text-muted">
            <span className="font-mono font-semibold tabular-nums text-ink">
              {formatTime(currentTime)}
            </span>
            <span className="font-mono tabular-nums">
              {duration > 0 ? formatTime(duration) : "--:--"}
            </span>
          </div>
        </div>
      </div>

      {/* Graceful Error Banner with Retry */}
      {status === "error" && errorMessage && (
        <div
          role="alert"
          className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-900"
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <AlertCircle className="size-3.5 shrink-0 text-rose-600" aria-hidden="true" />
            {errorMessage}
          </span>
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-berry shadow-xs hover:bg-soft"
          >
            <RotateCcw className="size-3" aria-hidden="true" />
            Retry
          </button>
        </div>
      )}
    </div>
  );
}
