import type { Metadata } from "next";
import AuthShell from "../../../components/auth/AuthShell";
import SignupForm from "../../../components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create an account | Invoice Studio",
  description: "Create your Invoice Studio account and build polished invoices.",
};

export default function SignupPage() {
  return (
    <AuthShell
      variant="signup"
      title="Create your account"
      description="Create professional invoices, organize your billing, and manage everything effortlessly in one place."
    >
      <SignupForm />
    </AuthShell>
  );
}
