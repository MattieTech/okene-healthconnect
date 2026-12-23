"use client";

import Image from "next/image";
import { ArrowRight, Baby, BellRing, CalendarHeart, ClipboardList, HeartPulse, type LucideIcon } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { SectionHeading } from "@/components/shared/section-heading";
import { ParallaxLayer, Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { routes, siteImages } from "@/config/site";

const items: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: CalendarHeart, title: "Antenatal appointments", text: "Book and keep track of each antenatal visit." },
  { icon: HeartPulse, title: "Pregnancy follow-ups", text: "Stay in touch with your midwife between visits." },
  { icon: ClipboardList, title: "Postnatal care", text: "Continued support for you and your newborn after delivery." },
  { icon: Baby, title: "Baby health records", text: "Growth, visits and notes kept safely in one place." },
  { icon: BellRing, title: "Immunization reminders", text: "Timely reminders so no vaccine is missed." },
];

export function MaternalCare() {
  return (
    <section id="maternal-care" aria-labelledby="maternal-title" className="bg-soft py-14 sm:py-24 lg:py-28">
      <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
        <ParallaxLayer offset={18}>
          <figure className="relative">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[1.25rem] border border-white shadow-lift min-[480px]:aspect-[5/4] sm:rounded-[1.5rem] lg:aspect-[4/5]">
              <Image
                src={siteImages.maternal.src}
                alt={siteImages.maternal.alt}
                fill
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="object-cover"
                style={{ objectPosition: siteImages.maternal.objectPosition }}
              />
            </div>
            <Reveal delay={0.14} y={14}>
              <figcaption className="absolute right-4 bottom-4 left-4 flex items-center gap-3 rounded-2xl border border-white/60 bg-white/92 p-4 shadow-soft backdrop-blur sm:right-auto sm:left-6 sm:bottom-6 sm:max-w-xs">
                <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-full bg-blush text-berry">
                  <BellRing className="size-4" aria-hidden="true" />
                </span>
                <span className="text-sm leading-snug text-ink">
                  <span className="block font-semibold">Gentle reminders</span>
                  <span className="text-muted">for visits and immunizations</span>
                </span>
              </figcaption>
            </Reveal>
          </figure>
        </ParallaxLayer>

        <div>
          <Reveal direction="right" blur>
            <SectionHeading
              id="maternal-title"
              eyebrow="For mothers and children"
              title={
                <>
                  Supporting mothers. <span className="text-berry">Caring for little ones.</span>
                </>
              }
              description="From the first antenatal visit to your child's early years, Okene HealthConnect helps you stay close to the care you and your baby need."
            />
          </Reveal>

          <StaggerGroup className="mt-8 space-y-1 sm:mt-10" stagger={0.055}>
            {items.map(({ icon: Icon, title, text }) => (
              <StaggerItem
                key={title}
                direction="right"
                className="flex gap-4 rounded-xl px-3 py-3 transition-colors duration-200 hover:bg-white/75 sm:-mx-3"
              >
                <span className="mt-0.5 inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-white text-accent shadow-soft">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span>
                  <span className="block font-semibold text-ink">{title}</span>
                  <span className="text-sm leading-relaxed text-muted">{text}</span>
                </span>
              </StaggerItem>
            ))}
          </StaggerGroup>

          <Reveal delay={0.18}>
            <ButtonLink href={routes.register} size="lg" className="mt-9 h-[3.25rem] w-full sm:mt-10 sm:h-12 sm:w-auto">
              Start your care journey <ArrowRight />
            </ButtonLink>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
