"use client";

import { motion, useReducedMotion } from "framer-motion";
import { CalendarPlus, MapPin, MessageCircleHeart, UserRoundPlus } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { DURATION, EASE_CALM, VIEWPORT_ONCE } from "@/components/motion/motion-config";

const steps = [
  {
    icon: UserRoundPlus,
    title: "Create your account",
    text: "Sign up with a few basic details to set up your personal health profile.",
  },
  {
    icon: MapPin,
    title: "Find a nearby participating PHC",
    text: "Browse Primary Healthcare Centres across Okene and the services they provide.",
  },
  {
    icon: CalendarPlus,
    title: "Book your appointment",
    text: "Choose a service and a convenient time, then get a confirmation and reminder.",
  },
  {
    icon: MessageCircleHeart,
    title: "Connect with healthcare professionals",
    text: "Message your care team, share voice notes and follow up after your visit.",
  },
];

export function HowItWorks() {
  const prefersReduced = useReducedMotion();

  return (
    <section id="how-it-works" aria-labelledby="how-title" className="border-y border-line bg-white py-14 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <SectionHeading
            id="how-title"
            eyebrow="How it works"
            title="Getting the care you need, made simpler."
            align="center"
          />
        </Reveal>

        <div className="relative mt-10 sm:mt-14 lg:mt-16">
          {/* Scroll-triggered connecting line on desktop */}
          <motion.span
            aria-hidden="true"
            initial={prefersReduced ? { scaleX: 1 } : { scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={VIEWPORT_ONCE}
            transition={{ duration: DURATION.slow + 0.15, ease: EASE_CALM }}
            className="absolute top-6 right-[12.5%] left-[12.5%] hidden h-px origin-left bg-gradient-to-r from-line via-accent/45 to-line lg:block"
          />

          <StaggerGroup className="relative grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8" stagger={0.08}>
            {steps.map(({ icon: Icon, title, text }, index) => (
              <StaggerItem key={title} className="group relative flex gap-5 lg:flex-col lg:items-center lg:gap-0 lg:text-center">
                {index < steps.length - 1 && (
                  <span aria-hidden="true" className="absolute top-14 -bottom-8 left-6 w-px bg-line sm:hidden" />
                )}
                <span className="relative z-10 inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-warm text-berry shadow-soft transition-[transform,border-color,background-color] duration-200 group-hover:scale-105 group-hover:border-accent/40 group-hover:bg-soft">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <div className="lg:mt-6">
                  <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">Step {String(index + 1).padStart(2, "0")}</p>
                  <h3 className="mt-2 text-lg leading-snug font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted lg:mx-auto lg:max-w-[15rem]">{text}</p>
                </div>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </div>
    </section>
  );
}
