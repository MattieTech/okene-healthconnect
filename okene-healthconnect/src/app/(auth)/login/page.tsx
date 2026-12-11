import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Stethoscope } from "lucide-react";
import { routes } from "@/config/site";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Login",
  description: "Sign in to your Okene HealthConnect account to manage appointments, family records and messages.",
};

export default function LoginPage() {
  const configured = isSupabaseConfigured();

  return (
    <AuthShell
      badge="Patient Portal"
      title="Welcome back"
      description="Sign in to access your healthcare account and records."
      footerSlot={
        <div className="flex justify-center pt-2">
          <Link
            href={routes.staffLogin}
            className="inline-flex items-center gap-2 rounded-2xl border border-line bg-white px-4 py-2.5 text-sm text-muted shadow-soft transition-colors hover:border-accent/40 hover:bg-soft focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Stethoscope className="size-4 text-berry" aria-hidden="true" />
            <span>Are you healthcare staff?</span>
            <span className="inline-flex items-center gap-1 font-semibold text-berry">
              Staff login <ArrowRight className="size-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      }
    >
      <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-white/70" />}>
        <LoginForm supabaseConfigured={configured} />
      </Suspense>
    </AuthShell>
  );
}
