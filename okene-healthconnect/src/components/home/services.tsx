import Link from "next/link";
import { ArrowUpRight, Baby, BookOpenText, HeartHandshake, Stethoscope, type LucideIcon } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";
import { routes } from "@/config/site";

type Service = {
  icon: LucideIcon;
  title: string;
  description: string;
  href: string;
  linkLabel: string;
};

const services: Service[] = [
  {
    icon: HeartHandshake,
    title: "Maternal and Antenatal Care",
    description: "Book antenatal visits, keep track of pregnancy follow-ups and stay supported through postnatal care.",
    href: routes.maternal,
    linkLabel: "Explore maternal care",
  },
  {
    icon: Baby,
    title: "Child Health and Immunization",
    description: "Keep your child's health records in one place and receive reminders for upcoming immunizations.",
    href: routes.maternal,
    linkLabel: "Explore child health",
  },
  {
    icon: Stethoscope,
    title: "General Healthcare Consultations",
    description: "Schedule consultations for everyday health concerns with professionals at a participating PHC.",
    href: routes.howItWorks,
    linkLabel: "See how booking works",
  },
  {
    icon: BookOpenText,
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
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <SectionHeading
            id="services-title"
            eyebrow="Healthcare services"
            title="Care for every stage of life."
            description="From pregnancy to childhood and beyond, find the essential primary healthcare services your family relies on."
          />
        </div>

        <ul className="-mx-5 mt-10 flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pb-3 [scrollbar-width:none] sm:mx-0 sm:mt-12 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:mt-14 lg:grid-cols-4 [&::-webkit-scrollbar]:hidden">
          {services.map(({ icon: Icon, title, description, href, linkLabel }) => (
            <li
              key={title}
              className="group flex w-[78%] max-w-[18rem] shrink-0 snap-start flex-col rounded-2xl border border-line bg-white p-6 transition-shadow duration-300 hover:shadow-lift sm:w-auto sm:max-w-none sm:p-7"
            >
              <span className="inline-flex size-11 items-center justify-center rounded-xl bg-blush text-berry">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <h3 className="mt-6 text-lg leading-snug font-semibold text-ink">{title}</h3>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">{description}</p>
              <Link
                href={href}
                className="mt-6 inline-flex items-center gap-1.5 self-start rounded text-sm font-semibold text-berry hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                {linkLabel}
                <ArrowUpRight className="size-4 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-muted sm:hidden" aria-hidden="true">
          Swipe to see all services →
        </p>
      </div>
    </section>
  );
}
