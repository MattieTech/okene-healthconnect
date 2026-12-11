"use client";

import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Clock, MapPinned, Stethoscope } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/shared/section-heading";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { routes } from "@/config/site";

const details = [
  { icon: MapPinned, text: "Locate participating centres across Okene" },
  { icon: Stethoscope, text: "See the services each centre provides" },
  { icon: Clock, text: "Check opening hours before you visit" },
];

export function FindPhc() {
  const prefersReduced = useReducedMotion();

  return (
    <section id="find-a-phc" aria-labelledby="find-title" className="bg-warm py-14 sm:py-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal y={22}>
          <div className="relative overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-soft">
            {/* Subtle map-grid texture — decorative only, no real locations implied */}
            <div
              aria-hidden="true"
              className="absolute inset-y-0 right-0 hidden w-1/2 opacity-70 lg:block"
              style={{
                backgroundImage:
                  "linear-gradient(to right, var(--line) 1px, transparent 1px), linear-gradient(to bottom, var(--line) 1px, transparent 1px)",
                backgroundSize: "44px 44px",
                maskImage: "linear-gradient(to left, black 30%, transparent)",
                WebkitMaskImage: "linear-gradient(to left, black 30%, transparent)",
              }}
            />
            <div aria-hidden="true" className="absolute top-1/2 right-[18%] hidden -translate-y-1/2 lg:block">
              <motion.span
                animate={prefersReduced ? undefined : { scale: [1, 1.16, 1], opacity: [0.65, 0.2, 0.65] }}
                transition={prefersReduced ? undefined : { duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -inset-10 rounded-full border border-accent/20"
              />
              <span className="absolute -inset-20 rounded-full border border-accent/10" />
              <span className="relative inline-flex size-14 items-center justify-center rounded-full bg-berry text-white shadow-lift">
                <MapPinned className="size-6" />
              </span>
            </div>

            <div className="relative max-w-2xl p-6 sm:p-12 lg:p-16">
              <span className="mb-5 flex size-12 items-center justify-center rounded-2xl bg-blush text-berry lg:hidden" aria-hidden="true">
                <MapPinned className="size-5" />
              </span>
              <Eyebrow>Find a PHC</Eyebrow>
              <h2 id="find-title" className="mt-4 text-[1.75rem] leading-[1.15] font-bold tracking-tight text-ink sm:text-4xl lg:text-[2.75rem]">
                Find care closer to home.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-pretty text-muted sm:text-lg">
                Patients will be able to explore the Primary Healthcare Centres participating in Okene HealthConnect, learn
                what each centre offers and choose the one that is most convenient for them.
              </p>

              <StaggerGroup className="mt-8 space-y-3" stagger={0.055}>
                {details.map(({ icon: Icon, text }) => (
                  <StaggerItem key={text} className="flex items-center gap-3 text-sm font-medium text-ink">
                    <Icon className="size-4 shrink-0 text-accent" aria-hidden="true" />
                    {text}
                  </StaggerItem>
                ))}
              </StaggerGroup>

              <ButtonLink href={routes.centres} size="lg" className="mt-9 h-[3.25rem] w-full sm:mt-10 sm:h-12 sm:w-auto">
                Explore Healthcare Centres <ArrowRight />
              </ButtonLink>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
