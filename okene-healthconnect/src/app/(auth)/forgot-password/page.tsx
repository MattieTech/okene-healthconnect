import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Recover access to your Okene HealthConnect patient or healthcare staff account.",
};

export default function ForgotPasswordPage() {
  const configured = isSupabaseConfigured();

  return (
    <AuthShell
      badge="Account Recovery"
      title="Reset your password"
      description="Enter your registered email address or phone number and we will guide you back into your account safely."
    >
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-white/70" />}>
        <ForgotPasswordForm supabaseConfigured={configured} />
      </Suspense>
    </AuthShell>
  );
}
