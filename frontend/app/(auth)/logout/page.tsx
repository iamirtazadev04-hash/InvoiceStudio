import type { Metadata } from "next";
import Link from "next/link";
import AuthShell from "../../../components/auth/AuthShell";

export const metadata: Metadata = {
  title: "Signed out | InvoiceStudio",
  description: "You have signed out of InvoiceStudio.",
};

export default function LogoutPage() {
  return (
    <AuthShell
      variant="login"
      title="You’re signed out."
      description="You’ve left InvoiceStudio. Your next invoice will be ready when you are."
    >
      <div className="auth-form auth-logout-actions">
        <Link className="auth-submit" href="/login">
          Log in again
        </Link>
        <Link className="auth-home-link" href="/">
          Return to InvoiceStudio
        </Link>
      </div>
    </AuthShell>
  );
}
