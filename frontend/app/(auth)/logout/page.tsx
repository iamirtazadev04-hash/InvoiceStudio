import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "../../../components/auth/AuthShell";

export const metadata: Metadata = {
  title: "Signed out | Invoice Studio",
  description: "You have signed out of Invoice Studio.",
};

export default function LogoutPage() {
  return (
    <AuthShell
      variant="login"
      title="You’re signed out."
      description="You’ve left Invoice Studio. Your next invoice will be ready when you are."
    >
      <div className="auth-form auth-logout-actions">
        <Link className="auth-submit" href="/login">
          Log in again
        </Link>
        <Link className="auth-home-link" href="/">
          Return to Invoice Studio
        </Link>
      </div>
    </AuthShell>
  );
}
