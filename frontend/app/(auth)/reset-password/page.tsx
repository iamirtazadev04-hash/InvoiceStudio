import type { Metadata } from "next";
import AuthShell from "../../../components/auth/AuthShell";
import ResetPasswordForm from "../../../components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password | Invoice Studio",
  description: "Set a new secure password for your Invoice Studio account.",
};

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const resetToken = typeof token === "string" ? token : "";

  return (
    <AuthShell
      variant="reset"
      title="Reset your password"
      description="Choose a new secure password to regain access to your account."
    >
      <ResetPasswordForm token={resetToken} />
    </AuthShell>
  );
}
