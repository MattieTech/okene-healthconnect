import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Globe, HeartPulse, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { routes, siteImages } from "@/config/site";
import { cn } from "@/lib/utils";

type AuthShellProps = {
  badge: string;
  title: string;
  description: string;
  panelVariant?: "patient" | "staff";
  maxWidth?: "default" | "wide";
  footerSlot?: ReactNode;
  children: ReactNode;
};

const PANEL_COPY = {
  patient: {
    pill: "Connected Maternal & Infant Care",
    heading: "Your health, connected to better care.",
    body: "Access essential healthcare services, manage appointments, and talk to qualified healthcare professionals across Okene.",
    dotClass: "bg-emerald-400",
  },
  staff: {
    pill: "Authorized Clinical & PHC Portal",
    heading: "Coordinated primary care across Okene.",
    body: "Secure clinical and administrative workspace for doctors, nurses, midwives, pharmacists, and PHC administrators.",
    dotClass: "bg-accent",
  },
} as const;

export function AuthShell({
  badge,
  title,
  description,
  panelVariant = "patient",
  maxWidth = "default",
  footerSlot,
  children,
}: AuthShellProps) {
  const copy = PANEL_COPY[panelVariant];

  return (
    <div className="min-h-dvh w-full bg-warm lg:grid lg:grid-cols-2">
      {/* Left editorial photography panel (desktop) */}
      <aside
        aria-label="Okene HealthConnect overview"
        className="relative hidden overflow-hidden bg-soft lg:flex lg:min-h-dvh lg:flex-col lg:justify-between lg:p-8 xl:p-10"
      >
        <Image
          src={siteImages.hero.src}
          alt={siteImages.hero.alt}
          fill
          priority
          sizes="50vw"
          className="object-cover object-[68%_center]"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-ink/65 via-ink/15 to-ink/5"
        />

        <div className="relative z-10 w-fit rounded-2xl border border-white/75 bg-white/90 px-4 py-2.5 shadow-soft backdrop-blur-md">
          <Logo />
        </div>

        <div className="relative z-10 rounded-[1.5rem] border border-white/30 bg-ink/45 p-7 text-white shadow-lift backdrop-blur-md">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/15 px-3.5 py-1 text-xs font-semibold text-white">
            <span className={cn("size-2 rounded-full", copy.dotClass)} aria-hidden="true" />
            {copy.pill}
          </span>

          <h2 className="mt-4 text-2xl leading-snug font-bold tracking-tight text-balance text-white xl:text-[1.75rem]">
            {copy.heading}
          </h2>
          <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85">{copy.body}</p>

          <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/15 px-3.5 py-1 text-xs font-medium text-white/95">
            {panelVariant === "staff" ? (
              <ShieldCheck className="size-3.5 text-blush" aria-hidden="true" />
            ) : (
              <HeartPulse className="size-3.5 text-blush" aria-hidden="true" />
            )}
            Kogi State PHC Digital Network
          </div>
        </div>
      </aside>

      {/* Right authentication form panel */}
      <div className="flex min-h-dvh flex-col bg-warm">
        {/* Mobile header */}
        <header className="glass-nav flex items-center justify-between px-5 py-3.5 lg:hidden">
          <Logo />
          <Link
            href={routes.home}
            className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-muted transition-colors hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Home
          </Link>
        </header>

        {/* Desktop top utility bar */}
        <div className="hidden items-center justify-end gap-3 px-8 pt-6 lg:flex xl:px-12">
          <span
            aria-label="Language: English"
            className="inline-flex items-center gap-1.5 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-ink"
          >
            <Globe className="size-3.5 text-muted" aria-hidden="true" />
            EN
          </span>
          <Link
            href={routes.home}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-medium text-muted transition-colors hover:bg-soft hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <ArrowLeft className="size-4" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        <main
          id="main"
          className={cn(
            "mx-auto flex w-full flex-1 flex-col justify-center px-5 py-8 sm:px-8 lg:py-10",
            maxWidth === "wide" ? "max-w-[33rem]" : "max-w-[27.5rem]",
          )}
        >
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold tracking-wide text-berry">
              {badge}
            </span>
            <h1 className="mt-3.5 text-[1.75rem] leading-tight font-extrabold tracking-tight text-ink sm:text-[2.125rem]">
              {title}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-pretty text-muted sm:text-[0.9375rem]">
              {description}
            </p>
          </div>

          <div className="glass-panel-strong mt-7 rounded-3xl p-5 sm:p-6">{children}</div>

          {footerSlot && <div className="mt-7">{footerSlot}</div>}
        </main>
      </div>
    </div>
  );
}
