"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import AuthShell from "../../components/auth/AuthShell";
import LoginForm from "../../components/auth/LoginForm";
import {
  getAccessToken,
  getAuthenticatedUser,
  restoreAuthSession,
} from "../../lib/auth/auth-api";

export default function LoginPageClient() {
  const router = useRouter();

  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    const user = getAuthenticatedUser();

    if (token && user) router.replace("/dashboard");
    else if (user) {
      restoreAuthSession().then((session) => {
        if (active && session?.accessToken) router.replace("/dashboard");
      }).catch(() => {});
    }

    return () => {
      active = false;
    };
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
