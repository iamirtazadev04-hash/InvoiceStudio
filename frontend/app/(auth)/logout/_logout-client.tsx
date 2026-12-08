"use client";

import { useEffect } from "react";
import Link from "next/link";
import AuthShell from "../../../components/auth/AuthShell";
import { logoutAuthUser } from "../../../lib/auth/auth-api";

export default function LogoutPageClient() {
  useEffect(() => {
    void logoutAuthUser();
  }, []);

  return (
    <AuthShell
      variant="login"
      title="You’re signed out."
      description="You’ve left Invoice XD. Your next invoice will be ready when you are."
    >
      <div className="auth-form auth-logout-actions">
        <Link className="auth-submit" href="/login">
          Log in again
        </Link>
        <Link className="auth-home-link" href="/">
          Return to Invoice XD
        </Link>
      </div>
    </AuthShell>
  );
}
