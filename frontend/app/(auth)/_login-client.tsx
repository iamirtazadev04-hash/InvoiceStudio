"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AuthShell from "../../components/auth/AuthShell";
import LoginForm from "../../components/auth/LoginForm";
import { getAccessToken, getAuthenticatedUser } from "../../lib/auth/auth-api";

export default function LoginPageClient() {
  const router = useRouter();

  useEffect(() => {
    const token = getAccessToken();
    const user = getAuthenticatedUser();
    if (token && user) {
      router.replace("/dashboard");
    }
  }, [router]);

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
