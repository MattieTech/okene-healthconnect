"use client";

import { CalendarCheck, MessagesSquare, Building2 } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";

const pillars = [
  {
    icon: Building2,
    title: "Services in one place",
    text: "See what participating Primary Healthcare Centres offer before you leave home.",
  },
  {
    icon: CalendarCheck,
    title: "Less waiting, more care",
    text: "Plan visits around booked appointments instead of uncertain queues.",
  },
  {
    icon: MessagesSquare,
    title: "Stay in touch",
    text: "Follow up with your healthcare team between visits through secure messages.",
  },
];

export function Introduction() {
  return (
    <section id="about" aria-labelledby="about-title" className="bg-white py-14 sm:py-24 lg:py-28">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 sm:px-8 lg:grid-cols-12 lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:col-span-5 lg:self-start">
          <Reveal direction="left" blur>
            <SectionHeading id="about-title" eyebrow="About Okene HealthConnect" title="Healthcare that puts people first." />
          </Reveal>
        </div>

        <div className="lg:col-span-7">
          <Reveal direction="right" delay={0.05}>
            <p className="text-lg leading-relaxed text-pretty text-ink sm:text-xl">
              Okene HealthConnect brings Primary Healthcare Centres across Okene onto one simple digital platform, so
              families can find services, book appointments and keep their health information organised.
            </p>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-5 text-base leading-relaxed text-pretty text-muted sm:text-lg">
              Patients, mothers and caregivers can communicate directly with doctors, nurses and midwives, while
              healthcare teams gain clearer records and more time for the people in front of them.
            </p>
          </Reveal>

          <StaggerGroup className="mt-10 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
            {pillars.map(({ icon: Icon, title, text }) => (
              <StaggerItem key={title} className="bg-warm p-6 transition-colors duration-200 hover:bg-soft/60">
                <Icon className="size-5 text-accent" aria-hidden="true" />
                <h3 className="mt-4 text-[0.9375rem] font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{text}</p>
              </StaggerItem>
            ))}
          </StaggerGroup>
        </div>
      </div>
    </section>
  );
}
