"use client";

import Link from "next/link";
import { useState, type ComponentProps, type MouseEvent } from "react";
import { useReducedMotion } from "framer-motion";
import { AnimatedLoaderRing } from "@/components/motion/animated-icons";
import { cn } from "@/lib/utils";

type Variant = "primary" | "accent" | "secondary" | "ghost" | "inverse";
type Size = "sm" | "md" | "lg";

const base =
  "group relative inline-flex items-center justify-center gap-2 overflow-hidden whitespace-nowrap rounded-full font-semibold transition-[color,background-color,border-color,box-shadow,transform] duration-200 ease-out active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-warm disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:transition-transform [&_svg]:duration-200";

const variants: Record<Variant, string> = {
  primary:
    "bg-berry text-white shadow-soft hover:bg-berry-dark hover:shadow-lift",
  accent:
    "bg-accent text-white shadow-soft hover:bg-berry hover:shadow-lift",
  secondary:
    "border border-line bg-white text-berry hover:border-accent/40 hover:bg-soft hover:shadow-soft",
  ghost: "text-ink hover:bg-soft hover:text-berry",
  inverse:
    "bg-white text-berry shadow-soft hover:bg-blush hover:shadow-lift",
};

const sizes: Record<Size, string> = {
  sm: "h-10 px-4 text-sm",
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-[0.9375rem]",
};

export function buttonVariants({
  variant = "primary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(base, variants[variant], sizes[size], className);
}

function useMagneticHover(enabled: boolean) {
  const prefersReduced = useReducedMotion();
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  const active = enabled && !prefersReduced;

  function onMouseMove(e: MouseEvent<HTMLElement>) {
    if (!active) return;
    if (typeof window !== "undefined" && !window.matchMedia("(pointer: fine)").matches) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
    const dy = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);
    setOffset({ x: dx * 3.5, y: dy * 2.5 });
  }

  function onMouseLeave() {
    if (offset.x !== 0 || offset.y !== 0) {
      setOffset({ x: 0, y: 0 });
    }
  }

  return {
    style: active
      ? { transform: `translate3d(${offset.x.toFixed(2)}px, ${offset.y.toFixed(2)}px, 0)` }
      : undefined,
    onMouseMove,
    onMouseLeave,
  };
}

function ButtonSheen({ variant }: { variant?: Variant }) {
  if (variant === "ghost" || variant === "secondary") return null;
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full"
    />
  );
}

type ButtonProps = ComponentProps<"button"> & {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  magnetic?: boolean;
};

export function Button({
  variant = "primary",
  size,
  loading = false,
  magnetic = true,
  className,
  type = "button",
  disabled,
  children,
  onMouseMove,
  onMouseLeave,
  ...props
}: ButtonProps) {
  const mag = useMagneticHover(magnetic && !disabled && !loading && variant !== "ghost");

  return (
    <button
      type={type}
      disabled={disabled || loading}
      style={mag.style}
      onMouseMove={(e) => {
        mag.onMouseMove(e);
        onMouseMove?.(e);
      }}
      onMouseLeave={(e) => {
        mag.onMouseLeave();
        onMouseLeave?.(e);
      }}
      className={buttonVariants({ variant, size, className })}
      {...props}
    >
      <ButtonSheen variant={variant} />
      {loading && <AnimatedLoaderRing />}
      {children}
    </button>
  );
}

type ButtonLinkProps = ComponentProps<typeof Link> & {
  variant?: Variant;
  size?: Size;
  magnetic?: boolean;
};

/** Link styled as a button with magnetic desktop micro-interaction and sheen sweep. */
export function ButtonLink({
  variant = "primary",
  size,
  magnetic = true,
  className,
  children,
  onMouseMove,
  onMouseLeave,
  ...props
}: ButtonLinkProps) {
  const mag = useMagneticHover(magnetic && variant !== "ghost");

  return (
    <Link
      style={mag.style}
      onMouseMove={(e) => {
        mag.onMouseMove(e);
        onMouseMove?.(e);
      }}
      onMouseLeave={(e) => {
        mag.onMouseLeave();
        onMouseLeave?.(e);
      }}
      className={buttonVariants({ variant, size, className })}
      {...props}
    >
      <ButtonSheen variant={variant} />
      {children}
    </Link>
  );
}
