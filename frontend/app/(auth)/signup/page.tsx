import type { Metadata } from "next";
import AuthShell from "../../../components/auth/AuthShell";
import SignupForm from "../../../components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create an account | InvoiceStudio",
  description: "Create your InvoiceStudio account and build polished invoices.",
};

type SignupPageProps = {
  searchParams: Promise<{ email?: string | string[] }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { email } = await searchParams;
  const initialEmail = typeof email === "string" ? email : "";

  return (
    <AuthShell
      variant="signup"
      title="Create your account"
      description="Create professional invoices, organize your billing, and manage everything effortlessly in one place."
    >
      <SignupForm initialEmail={initialEmail} />
    </AuthShell>
  );
}
