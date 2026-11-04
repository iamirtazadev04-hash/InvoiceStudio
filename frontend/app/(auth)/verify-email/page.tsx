import type { Metadata } from "next";
import AuthShell from "../../../components/auth/AuthShell";
import VerifyEmailPanel from "../../../components/auth/VerifyEmailPanel";

export const metadata: Metadata = {
  title: "Verify your email | Invoice Studio",
  description: "Confirm your email address to activate your Invoice Studio account.",
};

export default function VerifyEmailPage() {
  return (
    <AuthShell
      variant="verify"
      title="Change Your Email"
      description="We're making sure your account is linked to the right email. Verify your address to complete registration."
    >
      <VerifyEmailPanel />
    </AuthShell>
  );
}
