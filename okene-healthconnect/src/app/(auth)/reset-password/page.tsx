import type { Metadata } from "next";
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
      description="Create a strong password that you have not used previously on Okene HealthConnect."
    >
      <ResetPasswordForm supabaseConfigured={configured} />
    </AuthShell>
  );
}
