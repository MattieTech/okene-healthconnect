"use client";

import Image from "next/image";
import { motion, useReducedMotion } from "framer-motion";
import { EASE_CALM, SPRING_GENTLE } from "@/components/motion/motion-config";
import { cn } from "@/lib/utils";

export type Icon3DName =
  | "maternal-care"
  | "child-immunization"
  | "first-aid-stethoscope"
  | "health-education"
  | "qr-health-card"
  | "lab-microscope"
  | "care-clipboard"
  | "appointment-telehealth";

const ICON_3D_MAP: Record<Icon3DName, { src: string; alt: string; width: number; height: number }> = {
  "maternal-care": {
    src: "/images/icons-3d/maternal-care.png",
    alt: "3D mother and baby heart maternal care illustration",
    width: 220,
    height: 220,
  },
  "child-immunization": {
    src: "/images/icons-3d/child-immunization.png",
    alt: "3D pediatric immunization syringe and protective shield illustration",
    width: 220,
    height: 220,
  },
  "first-aid-stethoscope": {
    src: "/images/icons-3d/first-aid-stethoscope.png",
    alt: "3D medical kit, medicine bottles, and stethoscope illustration",
    width: 220,
    height: 223,
  },
  "health-education": {
    src: "/images/icons-3d/health-education.png",
    alt: "3D open medical guidebook and guidance badge illustration",
    width: 220,
    height: 220,
  },
  "qr-health-card": {
    src: "/images/icons-3d/qr-health-card.png",
    alt: "3D digital patient health ID and QR card illustration",
    width: 220,
    height: 220,
  },
  "lab-microscope": {
    src: "/images/icons-3d/lab-microscope.png",
    alt: "3D laboratory microscope, test tubes, and flask illustration",
    width: 220,
    height: 223,
  },
  "care-clipboard": {
    src: "/images/icons-3d/care-clipboard.png",
    alt: "3D medical clipboard, thermometer, and care essentials illustration",
    width: 220,
    height: 223,
  },
  "appointment-telehealth": {
    src: "/images/icons-3d/appointment-telehealth.png",
    alt: "3D appointment calendar, telehealth smartphone, and medication illustration",
    width: 220,
    height: 223,
  },
};

type Icon3DProps = {
  name: Icon3DName;
  size?: "sm" | "md" | "lg" | "xl";
  /** Subtle ambient breath for focal hero/empty-state illustrations only. */
  ambient?: boolean;
  /** Subtle interactive lift on hover. */
  interactive?: boolean;
  priority?: boolean;
  className?: string;
  alt?: string;
};

const sizeClasses: Record<NonNullable<Icon3DProps["size"]>, string> = {
  sm: "size-12",
  md: "size-16",
  lg: "size-20 sm:size-24",
  xl: "size-24 sm:size-28",
};

/**
 * Renders a crisp, aspect-preserved 3D healthcare illustration from the uploaded asset library.
 * Never stretches or distorts proportions (`object-contain`).
 */
export function Icon3D({
  name,
  size = "md",
  ambient = false,
  interactive = true,
  priority = false,
  className,
  alt,
}: Icon3DProps) {
  const prefersReduced = useReducedMotion();
  const asset = ICON_3D_MAP[name];

  return (
    <motion.span
      className={cn("relative inline-flex shrink-0 select-none items-center justify-center", sizeClasses[size], className)}
      animate={
        ambient && !prefersReduced
          ? {
              y: [0, -5, 0],
            }
          : undefined
      }
      transition={
        ambient && !prefersReduced
          ? {
              duration: 5.5,
              repeat: Infinity,
              ease: "easeInOut",
            }
          : undefined
      }
      whileHover={
        interactive && !prefersReduced
          ? {
              y: -3,
              scale: 1.03,
              transition: SPRING_GENTLE,
            }
          : undefined
      }
      whileTap={
        interactive && !prefersReduced
          ? {
              scale: 0.98,
              transition: { duration: 0.12, ease: EASE_CALM },
            }
          : undefined
      }
    >
      <Image
        src={asset.src}
        alt={alt ?? asset.alt}
        width={asset.width}
        height={asset.height}
        priority={priority}
        className="size-full object-contain drop-shadow-[0_10px_18px_rgba(41,35,51,0.08)]"
      />
    </motion.span>
  );
}
