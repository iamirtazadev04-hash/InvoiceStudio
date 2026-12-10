"use client";

import AuthShell from "../../components/auth/AuthShell";
import LoginForm from "../../components/auth/LoginForm";

export default function LoginPageClient() {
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
