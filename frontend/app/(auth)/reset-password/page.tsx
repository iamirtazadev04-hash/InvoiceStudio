import type { Metadata } from "next";
import ResetPasswordForm from "../../../components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password | Invoice XD",
  description: "Set a new secure password for your Invoice XD account.",
};

type ResetPasswordPageProps = {
  searchParams: Promise<{ token?: string | string[] }>;
};

export default async function ResetPasswordPage({
  searchParams,
}: ResetPasswordPageProps) {
  const { token } = await searchParams;
  const resetToken = typeof token === "string" ? token : "";

  return <ResetPasswordForm token={resetToken} />;
}
