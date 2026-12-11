import { CalendarPlus, MapPin, MessageCircleHeart, UserRoundPlus } from "lucide-react";
import { SectionHeading } from "@/components/shared/section-heading";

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
  return (
    <section id="how-it-works" aria-labelledby="how-title" className="border-y border-line bg-white py-14 sm:py-24 lg:py-28">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <SectionHeading
          id="how-title"
          eyebrow="How it works"
          title="Getting the care you need, made simpler."
          align="center"
        />

        <ol className="relative mt-10 grid gap-10 sm:mt-14 sm:grid-cols-2 lg:mt-16 lg:grid-cols-4 lg:gap-8">
          {/* Connecting line on desktop */}
          <span aria-hidden="true" className="absolute top-6 right-[12.5%] left-[12.5%] hidden h-px bg-gradient-to-r from-line via-accent/40 to-line lg:block" />

          {steps.map(({ icon: Icon, title, text }, index) => (
            <li key={title} className="relative flex gap-5 lg:flex-col lg:items-center lg:gap-0 lg:text-center">
              {index < steps.length - 1 && (
                <span aria-hidden="true" className="absolute top-14 -bottom-8 left-6 w-px bg-line sm:hidden" />
              )}
              <span className="relative z-10 inline-flex size-12 shrink-0 items-center justify-center rounded-full border border-line bg-warm text-berry shadow-soft">
                <Icon className="size-5" aria-hidden="true" />
              </span>
              <div className="lg:mt-6">
                <p className="text-xs font-bold tracking-[0.14em] text-accent uppercase">Step {String(index + 1).padStart(2, "0")}</p>
                <h3 className="mt-2 text-lg leading-snug font-semibold text-ink">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted lg:mx-auto lg:max-w-[15rem]">{text}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
