import type { Metadata } from "next";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { AuthShell } from "@/components/auth/auth-shell";
import { PatientRegisterForm } from "@/components/auth/patient-register-form";

export const metadata: Metadata = {
  title: "Patient Registration",
  description: "Create your Okene HealthConnect patient account to book PHC visits and connect with care teams.",
};

export default function PatientRegisterPage() {
  const configured = isSupabaseConfigured();

  return (
    <AuthShell
      badge="Patient Registration"
      title="Create your account"
      description="Start with a few essential details — you can add care preferences right after."
      maxWidth="wide"
    >
      <PatientRegisterForm supabaseConfigured={configured} />
    </AuthShell>
  );
}
