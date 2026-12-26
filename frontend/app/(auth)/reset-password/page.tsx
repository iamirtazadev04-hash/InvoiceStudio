import type { Metadata } from "next";
import ResetPasswordForm from "../../../components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password | Invoice XD",
  description: "Set a new secure password for your Invoice XD account.",
};

export default function ResetPasswordPage() {
  return <ResetPasswordForm />;
}
