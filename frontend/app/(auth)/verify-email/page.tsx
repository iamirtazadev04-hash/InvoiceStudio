import type { Metadata } from "next";
import VerifyEmailPanel from "../../../components/auth/VerifyEmailPanel";

export const metadata: Metadata = {
  title: "Verify your email | Invoice XD",
  description: "Confirm your email address to activate your Invoice XD account.",
};

export default function VerifyEmailPage() {
  return <VerifyEmailPanel />;
}
