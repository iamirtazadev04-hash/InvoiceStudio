import type { Metadata } from "next";
import AuthShell from "../../../components/auth/AuthShell";
import ResetPasswordForm from "../../../components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password | Invoice Studio",
  description: "Set a new secure password for your Invoice Studio account.",
};

export default function ResetPasswordPage() {
  return (
    <AuthShell
      variant="reset"
      title="Reset your password"
      description="Enter your email address, and we'll send you a secure link to reset your password and regain access to your account."
    >
      <ResetPasswordForm />
    </AuthShell>
  );
}
