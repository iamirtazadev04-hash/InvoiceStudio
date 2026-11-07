import type { Metadata } from "next";
import { cookies } from "next/headers";
import AuthShell from "../../../components/auth/AuthShell";
import ResetPasswordForm from "../../../components/auth/ResetPasswordForm";
import { hasValidRecoveryProof, RECOVERY_COOKIE_NAME } from "../../../lib/auth/recovery";
import { createSupabaseServerClient } from "../../../lib/supabase/server";

export const metadata: Metadata = {
  title: "Choose a new password | Invoice Studio",
  description: "Set a new secure password for your Invoice Studio account.",
};

export default async function ResetPasswordPage() {
  let recoveryAuthorized = false;
  try {
    const cookieStore = await cookies();
    const recoveryProof = cookieStore.get(RECOVERY_COOKIE_NAME)?.value;
    const supabase = await createSupabaseServerClient();
    const { data, error } = await supabase.auth.getUser();
    recoveryAuthorized = Boolean(
      !error && data.user && hasValidRecoveryProof(recoveryProof, data.user.id),
    );
  } catch {
    recoveryAuthorized = false;
  }

  return (
    <AuthShell
      variant="reset"
      title="Reset your password"
      description="Enter your email address, and we'll send you a secure link to reset your password and regain access to your account."
    >
      <ResetPasswordForm recoveryAuthorized={recoveryAuthorized} />
    </AuthShell>
  );
}
