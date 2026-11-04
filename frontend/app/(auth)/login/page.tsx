import type { Metadata } from "next";
import AuthShell from "../../../components/auth/AuthShell";
import LoginForm from "../../../components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log in | Invoice Studio",
  description: "Log in to your Invoice Studio account.",
};

export default function LoginPage() {
  return (
    <AuthShell
      variant="login"
      title="Welcome back."
      description="Sign in to continue to your Invoice generator workspace. Your business is right where you left it."
    >
      <LoginForm />
    </AuthShell>
  );
}
