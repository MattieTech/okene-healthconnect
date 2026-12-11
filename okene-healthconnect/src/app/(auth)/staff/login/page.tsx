import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, HeartPulse } from "lucide-react";
import { routes } from "@/config/site";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { StaffLoginForm } from "@/components/auth/staff-login-form";

export const metadata: Metadata = {
  title: "Healthcare Staff Login",
  description:
    "Authorized sign-in for doctors, nurses, midwives, pharmacists, health workers and Primary Healthcare Centre administrators across Okene.",
};

export default function StaffLoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <AuthShell
      badge="Healthcare Staff Portal"
      title="Clinical & admin access"
      description="Sign in with your administrator-approved staff account. Your workspace opens automatically based on your verified role."
      panelVariant="staff"
      footerSlot={
        <div className="flex justify-center pt-1">
          <Link
            href={routes.login}
            className="inline-flex items-center gap-2 rounded-2xl border border-line bg-white px-4 py-2.5 text-sm text-muted shadow-soft transition-colors hover:border-accent/40 hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <HeartPulse className="size-4 text-accent" aria-hidden="true" />
            <span>Visiting as a patient?</span>
            <span className="inline-flex items-center gap-1 font-semibold text-berry">
              Patient login <ArrowRight className="size-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      }
    >
      <Suspense fallback={<div className="h-80 animate-pulse rounded-2xl bg-white/70" />}>
        <StaffLoginForm supabaseConfigured={configured} />
      </Suspense>
    </AuthShell>
  );
}
