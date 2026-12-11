"use client";

import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Reveal } from "@/components/motion/scroll-reveal";
import { routes } from "@/config/site";

export function FinalCta() {
  return (
    <section aria-labelledby="cta-title" className="bg-warm pb-14 sm:pb-24">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal y={20} scale={0.985}>
          <div className="relative overflow-hidden rounded-[1.5rem] bg-berry px-6 py-12 text-center shadow-lift sm:rounded-[1.75rem] sm:px-12 sm:py-20">
            <div aria-hidden="true" className="absolute -top-24 -right-24 size-72 rounded-full border border-white/10" />
            <div aria-hidden="true" className="absolute -bottom-32 -left-20 size-80 rounded-full border border-white/10" />

            <h2
              id="cta-title"
              className="relative mx-auto max-w-3xl text-[1.75rem] leading-[1.15] font-bold tracking-tight text-balance text-white sm:text-4xl lg:text-5xl"
            >
              Take a simpler approach to your healthcare journey.
            </h2>
            <p className="relative mx-auto mt-5 max-w-xl text-base leading-relaxed text-white/80 sm:text-lg">
              Connect with healthcare professionals and access essential healthcare services through Okene HealthConnect.
            </p>
            <ButtonLink href={routes.register} variant="inverse" size="lg" className="relative mt-8 h-[3.25rem] w-full sm:mt-9 sm:h-12 sm:w-auto">
              Get Started <ArrowRight />
            </ButtonLink>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
