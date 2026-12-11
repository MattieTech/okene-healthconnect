import type { ReactNode } from "react";
import { PageTransition } from "@/components/motion/page-transition";

export default function ProtectedLayout({ children }: { children: ReactNode }) {
  return <PageTransition className="flex min-h-dvh flex-col">{children}</PageTransition>;
}
