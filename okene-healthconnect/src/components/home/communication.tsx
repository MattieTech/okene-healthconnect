"use client";

import { ArrowRight, AudioLines, Info, MessageSquareText, Phone, Video, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/section-heading";
import { MessagePreview } from "@/components/home/message-preview";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { routes } from "@/config/site";

const features: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: MessageSquareText, title: "Private text messaging", text: "Ask questions and receive guidance from your care team." },
  { icon: AudioLines, title: "Voice notes", text: "Speak naturally when typing is not convenient." },
  { icon: Phone, title: "Audio consultations", text: "Talk through follow-ups without travelling to the centre." },
  { icon: Video, title: "Video consultations", text: "Face-to-face conversations with professionals, from home." },
];

/**
 * Mobile order: heading → chat preview → features.
 * Desktop: heading and features on the left, preview on the right.
 */
export function Communication() {
  return (
    <section id="communication" aria-labelledby="communication-title" className="bg-white py-14 sm:py-24 lg:py-28">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 sm:px-8 lg:grid-cols-12 lg:gap-x-16 lg:gap-y-10">
        <div className="min-w-0 lg:col-span-6 lg:row-start-1 lg:self-end">
          <Reveal direction="left" blur>
            <SectionHeading
              id="communication-title"
              eyebrow="Stay connected"
              title="Your healthcare team, just a message away."
              description="Okene HealthConnect lets patients communicate securely with authorised healthcare professionals at participating PHCs."
            />
          </Reveal>
        </div>

        <div className="relative min-w-0 lg:col-span-6 lg:col-start-7 lg:row-span-2 lg:row-start-1 lg:self-center">
          <Reveal direction="right" delay={0.08}>
            <div aria-hidden="true" className="absolute inset-x-6 top-10 bottom-10 rounded-[2rem] bg-soft max-sm:hidden sm:inset-x-16 lg:inset-x-10" />
            <div className="relative sm:py-8">
              <MessagePreview />
            </div>
          </Reveal>
        </div>

        <div className="min-w-0 lg:col-span-6 lg:row-start-2">
          <StaggerGroup className="grid grid-cols-2 gap-x-5 gap-y-7 sm:gap-x-8" stagger={0.06}>
            {features.map(({ icon: Icon, title, text }) => (
              <StaggerItem key={title} className="group">
                <span className="inline-flex size-10 items-center justify-center rounded-xl border border-line bg-soft text-berry transition-colors duration-200 group-hover:border-accent/40 group-hover:bg-blush/70">
                  <Icon className="size-[1.125rem]" aria-hidden="true" />
                </span>
                <h3 className="mt-3 text-[0.9375rem] font-semibold text-ink sm:mt-4 sm:text-base">{title}</h3>
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-muted sm:text-sm">{text}</p>
              </StaggerItem>
            ))}
          </StaggerGroup>

          <Reveal delay={0.14}>
            <ButtonLink href={routes.register} size="lg" className="mt-9 w-full sm:w-auto">
              Start Chatting <ArrowRight />
            </ButtonLink>
          </Reveal>

          <Reveal delay={0.2}>
            <p className="mt-8 flex gap-3 rounded-xl border border-line bg-warm p-4 text-sm leading-relaxed text-muted">
              <Info className="mt-0.5 size-4 shrink-0 text-berry" aria-hidden="true" />
              <span>
                Remote communication complements, but does not replace, emergency medical care. In an emergency, go to the
                nearest health facility immediately.
              </span>
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
