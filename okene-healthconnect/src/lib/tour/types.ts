import type { UserRole } from "@/lib/auth/roles";

export type TourPlacement = "top" | "bottom" | "left" | "right" | "auto";

export type TourStep = {
  id: string;
  title: string;
  description: string;
  howToUse?: string;
  badge?: string;
  target: string;
  fallbackTarget?: string;
  route?: string;
  navGroup?: string;
  placement?: TourPlacement;
  padding?: number;
};

export type RoleTourConfig = {
  role: UserRole;
  roleTitle: string;
  welcomeHeadline: string;
  welcomeDescription: string;
  estimatedTime: string;
  steps: TourStep[];
};
