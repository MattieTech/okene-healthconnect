"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { Reveal, StaggerGroup, StaggerItem } from "@/components/motion/scroll-reveal";
import { Icon3D, type Icon3DName } from "@/components/motion/icon-3d";
import { routes } from "@/config/site";

type Service = {
  icon3d: Icon3DName;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
};

const services: Service[] = [
  {
    icon3d: "maternal-care",
    title: "Maternal and Antenatal Care",
    description: "Book antenatal visits, keep track of pregnancy follow-ups and stay supported through postnatal care.",
    href: routes.maternal,
    linkLabel: "Explore maternal care",
  },
  {
    icon3d: "child-immunization",
    title: "Child Health and Immunization",
    description: "Keep your child's health records in one place and receive reminders for upcoming immunizations.",
    href: routes.maternal,
    linkLabel: "Explore child health",
  },
  {
    icon3d: "first-aid-stethoscope",
    title: "General Healthcare Consultations",
    description: "Schedule consultations for everyday health concerns with professionals at a participating PHC.",
    href: routes.howItWorks,
    linkLabel: "See how booking works",
  },
  {
    icon3d: "health-education",
    title: "Health Education and Guidance",
    description: "Read trusted guidance on nutrition, hygiene, pregnancy and child wellbeing from healthcare teams.",
    href: routes.communication,
    linkLabel: "Learn about guidance",
  },
];

export function Services() {
  return (
    <section id="services" aria-labelledby="services-title" className="bg-warm py-14 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <Reveal>
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <SectionHeading
              id="services-title"
              eyebrow="Healthcare services"
              title="Care for every stage of life."
              description="From pregnancy to childhood and beyond, find the essential primary healthcare services your family relies on."
            />
          </div>
        </Reveal>

        <StaggerGroup className="-mx-5 mt-10 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 [scrollbar-width:none] sm:mx-0 sm:mt-12 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:mt-14 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
          {services.map(({ icon3d, title, description, href, linkLabel }, idx) => (
            <StaggerItem
              key={title}
              direction={idx % 2 === 0 ? "bottom" : "scale"}
              className="group flex w-[78%] max-w-[18rem] shrink-0 snap-start flex-col rounded-2xl border border-line bg-white p-6 transition-[transform,box-shadow,border-color] duration-300 ease-out hover:-translate-y-1 hover:border-accent/35 hover:shadow-lift sm:w-auto sm:max-w-none sm:p-7"
            >
              <div className="inline-flex size-16 items-center justify-center rounded-2xl bg-soft/80 p-2 transition-colors duration-200 group-hover:bg-blush/60">
                <Icon3D name={icon3d} size="sm" interactive={false} />
              </div>
              <h3 className="mt-5 text-lg leading-snug font-semibold text-ink">{title}</h3>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{description}</p>
              <Link
                href={href}
                className="mt-6 inline-flex items-center gap-1.5 self-start rounded text-sm font-semibold text-berry transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {linkLabel}
                <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
            </StaggerItem>
          ))}
        </StaggerGroup>
        <p className="mt-3 text-xs text-muted sm:hidden" aria-hidden="true">
          Swipe to see all services →
        </p>
      </div>
    </section>
  );
}
