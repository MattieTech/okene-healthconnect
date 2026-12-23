import type { Metadata } from "next";
import { Suspense } from "react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";

export const metadata: Metadata = {
  title: "Set New Password",
  description: "Set a new password for your Okene HealthConnect account.",
};

export default function ResetPasswordPage() {
  const configured = isSupabaseConfigured();

  return (
    <AuthShell
      badge="Set New Password"
      title="Choose a new password"
      description="Enter your 6-digit verification code and create a strong new password."
    >
      <Suspense fallback={<div className="h-64 animate-pulse rounded-2xl bg-soft" />}>
        <ResetPasswordForm supabaseConfigured={configured} />
      </Suspense>
    </AuthShell>
  );
}
