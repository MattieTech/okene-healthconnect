import { ArrowLeft, Clock } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

/** Shared placeholder for routes that will be built in later modules. */
export function ComingSoon({ title, description }: { title: string; description: string }) {
  return (
    <section className="flex flex-1 items-center bg-soft py-24">
      <div className="mx-auto max-w-xl px-5 text-center sm:px-8">
        <span className="inline-flex size-12 items-center justify-center rounded-full bg-white text-berry shadow-soft">
          <Clock className="size-5" aria-hidden="true" />
        </span>
        <h1 className="mt-6 text-3xl font-bold tracking-tight text-ink sm:text-4xl">{title}</h1>
        <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">{description}</p>
        <ButtonLink href="/" variant="secondary" size="lg" className="mt-8">
          <ArrowLeft /> Back to homepage
        </ButtonLink>
      </div>
    </section>
  );
}
