import type { Metadata } from "next";
import ForgotPasswordForm from "../../../components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password | Invoice XD",
  description: "Request a secure password reset link for Invoice XD.",
};

export default function ForgotPasswordPage() {
  return <ForgotPasswordForm />;
}
