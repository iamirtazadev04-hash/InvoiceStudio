import type { Metadata } from "next";
import SignupShell from "../../../components/auth/SignupShell";
import SignupForm from "../../../components/auth/SignupForm";

export const metadata: Metadata = {
  title: "Create an account | Invoice XD",
  description: "Create your Invoice XD account and build polished invoices.",
};

type SignupPageProps = {
  searchParams: Promise<{ email?: string | string[] }>;
};

export default async function SignupPage({ searchParams }: SignupPageProps) {
  const { email } = await searchParams;
  const initialEmail = typeof email === "string" ? email : "";

  return (
    <SignupShell>
      <SignupForm initialEmail={initialEmail} />
    </SignupShell>
  );
}
