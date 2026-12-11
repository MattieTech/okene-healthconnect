import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("inline-flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-berry uppercase", className)}>
      <span aria-hidden="true" className="h-px w-6 bg-accent" />
      {children}
    </p>
  );
}

type SectionHeadingProps = {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  align?: "left" | "center";
  id?: string;
  className?: string;
};

export function SectionHeading({ eyebrow, title, description, align = "left", id, className }: SectionHeadingProps) {
  return (
    <div className={cn("max-w-2xl", align === "center" && "mx-auto text-center", className)}>
      {eyebrow && <Eyebrow className={align === "center" ? "justify-center" : undefined}>{eyebrow}</Eyebrow>}
      <h2
        id={id}
        className="mt-4 text-[1.75rem] leading-[1.15] font-bold tracking-tight text-balance text-ink sm:text-4xl lg:text-[2.75rem]"
      >
        {title}
      </h2>
      {description && <p className="mt-5 text-base leading-relaxed text-pretty text-muted sm:text-lg">{description}</p>}
    </div>
  );
}
