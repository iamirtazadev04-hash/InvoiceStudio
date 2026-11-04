import type { Metadata } from "next";
import AuthShell from "../../../components/auth/AuthShell";
import ForgotPasswordForm from "../../../components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password | Invoice Studio",
  description: "Request a secure password reset link for Invoice Studio.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      variant="reset"
      title="Reset your password"
      description="Enter your email address, and we'll send you a secure link to reset your password and regain access to your account."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
