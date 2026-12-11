"use client";

import Image from "next/image";
import { useRef } from "react";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowRight, HeartPulse } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/shared/section-heading";
import { Icon3D } from "@/components/motion/icon-3d";
import { DURATION, EASE_CALM } from "@/components/motion/motion-config";
import { routes, siteImages } from "@/config/site";

/**
 * Hero — three art-directed layouts of the same photograph:
 * - Mobile (< sm): photo runs edge-to-edge behind the floating header and fades into
 *   the copy below, keeping the mother, baby and healthcare worker fully visible.
 * - Tablet / small laptop (sm – xl): copy above a framed, cropped photo.
 * - Desktop (xl+): photo fills the right side and blends into the soft pink background.
 */
export function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const prefersReduced = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const desktopPhotoY = useTransform(scrollYProgress, [0, 1], prefersReduced ? [0, 0] : [0, 36]);
  const desktopPhotoScale = useTransform(scrollYProgress, [0, 1], prefersReduced ? [1, 1] : [1, 1.04]);

  const enter = (delay: number) =>
    prefersReduced
      ? { initial: { opacity: 1 }, animate: { opacity: 1 } }
      : {
          initial: { opacity: 0, y: 16 },
          animate: { opacity: 1, y: 0 },
          transition: { duration: DURATION.base, delay, ease: EASE_CALM },
        };

  return (
    <section
      ref={sectionRef}
      aria-labelledby="hero-title"
      className="relative isolate -mt-[4.75rem] overflow-hidden bg-soft sm:mt-0"
    >
      {/* Mobile photograph */}
      <div className="relative h-[27rem] sm:hidden">
        <Image
          src={siteImages.hero.src}
          alt={siteImages.hero.alt}
          fill
          priority
          sizes="(min-width: 640px) 0px, 200vw"
          className="object-cover object-[88%_center]"
        />
        <div aria-hidden="true" className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-soft/70 to-transparent" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-soft via-soft/80 to-transparent" />
      </div>

      {/* Desktop full-bleed photograph with subtle scroll parallax */}
      <motion.div
        style={{ y: desktopPhotoY, scale: desktopPhotoScale }}
        className="absolute inset-y-0 right-0 -z-10 hidden w-[72%] xl:block"
      >
        <Image
          src={siteImages.hero.src}
          alt={siteImages.hero.alt}
          fill
          priority
          sizes="(min-width: 1280px) 72vw, 0px"
          className="object-cover object-right"
        />
        <div aria-hidden="true" className="absolute inset-y-0 left-0 w-2/5 bg-gradient-to-r from-soft via-soft/70 to-transparent" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-soft/60 to-transparent" />
      </motion.div>

      <div className="relative mx-auto -mt-20 max-w-7xl px-5 pb-12 sm:mt-0 sm:px-8 sm:pt-14 sm:pb-12 lg:pt-16 xl:flex xl:min-h-[640px] xl:items-center xl:py-20">
        <div className="max-w-xl xl:max-w-[30rem] 2xl:max-w-[32rem]">
          <motion.div {...enter(0.02)}>
            <Eyebrow>Your health, our priority</Eyebrow>
          </motion.div>

          <motion.h1
            id="hero-title"
            {...enter(0.08)}
            className="mt-4 text-[2.375rem] leading-[1.05] font-extrabold tracking-[-0.03em] text-ink min-[400px]:text-[2.625rem] sm:mt-5 sm:text-6xl xl:text-[3.75rem]"
          >
            Better Healthcare, <span className="text-berry">Closer to You.</span>
          </motion.h1>

          <motion.p
            {...enter(0.14)}
            className="mt-4 max-w-lg text-[0.9375rem] leading-relaxed text-pretty text-muted sm:mt-6 sm:text-lg"
          >
            Access essential healthcare services, connect with healthcare professionals and manage your family&rsquo;s
            healthcare journey through one simple digital platform.
          </motion.p>

          <motion.div {...enter(0.2)} className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row">
            <ButtonLink href={routes.register} size="lg" className="h-[3.25rem] sm:h-12">
              Get Started <ArrowRight />
            </ButtonLink>
            <ButtonLink href={routes.services} variant="secondary" size="lg" className="h-[3.25rem] sm:h-12">
              Explore Healthcare Services
            </ButtonLink>
          </motion.div>

          <motion.p {...enter(0.26)} className="mt-7 flex items-center gap-3 text-sm text-muted sm:mt-8">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-accent shadow-soft">
              <HeartPulse className="size-4" aria-hidden="true" />
            </span>
            Connecting patients and healthcare professionals across Okene.
          </motion.p>
        </div>

        {/* Subtle 3D care badge anchored at bottom-right on wide desktop */}
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DURATION.slow, delay: 0.32, ease: EASE_CALM }}
          className="pointer-events-none absolute right-8 bottom-8 hidden items-center gap-3 rounded-2xl border border-white/75 bg-white/90 px-4 py-3 shadow-lift backdrop-blur-md xl:flex"
        >
          <Icon3D name="appointment-telehealth" size="sm" ambient priority />
          <div className="pr-1">
            <p className="text-xs font-bold text-ink">Primary Care &amp; Telehealth</p>
            <p className="text-[0.7rem] text-muted">Book visits across Okene PHCs</p>
          </div>
        </motion.div>

        {/* Tablet / small-laptop photograph */}
        <motion.div
          initial={prefersReduced ? { opacity: 1 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: DURATION.slow, delay: 0.22, ease: EASE_CALM }}
          className="relative mt-10 hidden overflow-hidden rounded-[1.25rem] border border-white shadow-lift sm:block xl:hidden"
        >
          <div className="relative aspect-[16/9]">
            <Image
              src={siteImages.hero.src}
              alt={siteImages.hero.alt}
              fill
              sizes="(min-width: 1280px) 0px, (min-width: 640px) 90vw, 0px"
              className="object-cover object-[80%_center]"
            />
          </div>
        </motion.div>
      </div>
    </section>
  );
}
