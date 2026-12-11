import Image from "next/image";
import { ArrowRight, HeartPulse } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";
import { Eyebrow } from "@/components/shared/section-heading";
import { routes, siteImages } from "@/config/site";

/**
 * Hero — three art-directed layouts of the same photograph:
 * - Mobile (< sm): photo runs edge-to-edge behind the floating header and fades into
 *   the copy below, keeping the mother, baby and healthcare worker fully visible.
 * - Tablet / small laptop (sm – xl): copy above a framed, cropped photo.
 * - Desktop (xl+): photo fills the right side and blends into the soft pink background.
 */
export function Hero() {
  return (
    <section aria-labelledby="hero-title" className="relative isolate -mt-[4.75rem] overflow-hidden bg-soft sm:mt-0">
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

      {/* Desktop full-bleed photograph */}
      <div className="absolute inset-y-0 right-0 -z-10 hidden w-[72%] xl:block">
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
      </div>

      <div className="relative mx-auto -mt-20 max-w-7xl px-5 pb-12 sm:mt-0 sm:px-8 sm:pt-14 sm:pb-12 lg:pt-16 xl:flex xl:min-h-[640px] xl:items-center xl:py-20">
        <div className="max-w-xl xl:max-w-[30rem] 2xl:max-w-[32rem]">
          <Eyebrow>Your health, our priority</Eyebrow>

          <h1
            id="hero-title"
            className="mt-4 text-[2.375rem] leading-[1.05] font-extrabold tracking-[-0.03em] text-ink min-[400px]:text-[2.625rem] sm:mt-5 sm:text-6xl xl:text-[3.75rem]"
          >
            Better Healthcare, <span className="text-berry">Closer to You.</span>
          </h1>

          <p className="mt-4 max-w-lg text-[0.9375rem] leading-relaxed text-pretty text-muted sm:mt-6 sm:text-lg">
            Access essential healthcare services, connect with healthcare professionals and manage your family&rsquo;s
            healthcare journey through one simple digital platform.
          </p>

          <div className="mt-7 flex flex-col gap-3 sm:mt-8 sm:flex-row">
            <ButtonLink href={routes.register} size="lg" className="h-[3.25rem] sm:h-12">
              Get Started <ArrowRight />
            </ButtonLink>
            <ButtonLink href={routes.services} variant="secondary" size="lg" className="h-[3.25rem] sm:h-12">
              Explore Healthcare Services
            </ButtonLink>
          </div>

          <p className="mt-7 flex items-center gap-3 text-sm text-muted sm:mt-8">
            <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-white text-accent shadow-soft">
              <HeartPulse className="size-4" aria-hidden="true" />
            </span>
            Connecting patients and healthcare professionals across Okene.
          </p>
        </div>

        {/* Tablet / small-laptop photograph */}
        <div className="relative mt-10 hidden overflow-hidden rounded-[1.25rem] border border-white shadow-lift sm:block xl:hidden">
          <div className="relative aspect-[16/9]">
            <Image
              src={siteImages.hero.src}
              alt={siteImages.hero.alt}
              fill
              sizes="(min-width: 1280px) 0px, (min-width: 640px) 90vw, 0px"
              className="object-cover object-[80%_center]"
            />
          </div>
        </div>
      </div>
    </section>
  );
}
