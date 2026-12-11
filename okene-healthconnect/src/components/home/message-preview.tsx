"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CheckCheck, ChevronLeft, Mic, Paperclip, Phone, Play, SendHorizontal, Video } from "lucide-react";
import { DURATION, EASE_CALM, VIEWPORT_ONCE } from "@/components/motion/motion-config";

// Deterministic waveform heights for the voice-note bubble.
const wave = [6, 10, 16, 9, 20, 14, 8, 18, 12, 22, 10, 15, 7, 17, 11, 19, 9, 13, 6, 10, 14, 8];

/**
 * Interactive-feeling preview of the in-app messaging experience.
 * Hidden from assistive tech as a group; the surrounding section describes the features.
 */
export function MessagePreview() {
  const prefersReduced = useReducedMotion();

  const bubble = (delay: number, fromRight = false) =>
    prefersReduced
      ? {}
      : {
          initial: { opacity: 0, y: 10, x: fromRight ? 8 : -8 },
          whileInView: { opacity: 1, y: 0, x: 0 },
          viewport: VIEWPORT_ONCE,
          transition: { duration: DURATION.base, delay, ease: EASE_CALM },
        };

  return (
    <motion.div
      role="img"
      aria-label="Preview of a private conversation between a patient and a midwife, including a voice note and call options."
      initial={prefersReduced ? false : { opacity: 0, y: 18, scale: 0.985 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={VIEWPORT_ONCE}
      transition={{ duration: DURATION.slow, ease: EASE_CALM }}
      className="relative mx-auto w-full max-w-[25rem]"
    >
      <div className="overflow-hidden rounded-[1.5rem] border border-line bg-white shadow-lift sm:rounded-[1.75rem]">
        {/* Header */}
        <div className="flex items-center gap-2.5 border-b border-line px-3 py-3 sm:gap-3 sm:px-4 sm:py-3.5">
          <ChevronLeft className="size-5 shrink-0 text-muted" aria-hidden="true" />
          <span className="relative inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-sm font-bold text-berry">
            MW
            <span className="absolute right-0 bottom-0 size-2.5 rounded-full border-2 border-white bg-emerald-500" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-ink">Midwife · Antenatal Team</p>
            <p className="text-xs text-muted">Online</p>
          </div>
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-berry">
            <Phone className="size-4" aria-hidden="true" />
          </span>
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-berry">
            <Video className="size-4" aria-hidden="true" />
          </span>
        </div>

        {/* Conversation */}
        <div className="space-y-3 bg-warm px-3.5 py-4 text-[0.8125rem] sm:px-4 sm:py-5 sm:text-sm">
          <p className="mx-auto w-fit rounded-full bg-white px-3 py-1 text-[0.6875rem] font-medium text-muted shadow-sm">Today</p>

          <motion.div {...bubble(0.08)} className="max-w-[80%] rounded-2xl rounded-tl-md border border-line bg-white px-4 py-2.5 text-ink">
            Good morning! How are you feeling since your last antenatal visit?
            <span className="mt-1 block text-right text-[0.6875rem] text-muted">9:02 AM</span>
          </motion.div>

          <motion.div {...bubble(0.18, true)} className="ml-auto max-w-[80%] rounded-2xl rounded-tr-md bg-berry px-4 py-2.5 text-white">
            Much better, thank you. Is my next appointment still on Thursday?
            <span className="mt-1 flex items-center justify-end gap-1 text-[0.6875rem] text-white/75">
              9:05 AM <CheckCheck className="size-3.5" aria-hidden="true" />
            </span>
          </motion.div>

          {/* Voice note */}
          <motion.div {...bubble(0.28)} className="flex max-w-[85%] items-center gap-3 rounded-2xl rounded-tl-md border border-line bg-white px-3 py-2.5">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-accent text-white">
              <Play className="ml-0.5 size-3.5 fill-current" aria-hidden="true" />
            </span>
            <span className="flex h-6 min-w-0 flex-1 items-center gap-[3px] overflow-hidden" aria-hidden="true">
              {wave.map((h, i) => (
                <span key={i} className={i < 8 ? "w-[3px] rounded-full bg-accent" : "w-[3px] rounded-full bg-blush"} style={{ height: h }} />
              ))}
            </span>
            <span className="text-[0.6875rem] font-medium text-muted">0:24</span>
          </motion.div>

          <motion.div {...bubble(0.38)} className="max-w-[80%] rounded-2xl rounded-tl-md border border-line bg-white px-4 py-2.5 text-ink max-sm:hidden">
            Yes — Thursday at 10:00 AM. Remember to bring your antenatal card.
            <span className="mt-1 block text-right text-[0.6875rem] text-muted">9:07 AM</span>
          </motion.div>
        </div>

        {/* Composer */}
        <div className="flex items-center gap-2 border-t border-line px-2.5 py-2.5 sm:px-3 sm:py-3">
          <Paperclip className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="min-w-0 flex-1 truncate rounded-full bg-soft px-3.5 py-2.5 text-sm text-muted sm:px-4">Type a message…</span>
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-soft text-berry">
            <Mic className="size-4" aria-hidden="true" />
          </span>
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-berry text-white">
            <SendHorizontal className="size-4" aria-hidden="true" />
          </span>
        </div>
      </div>
    </motion.div>
  );
}
