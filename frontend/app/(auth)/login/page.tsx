import type { Metadata } from "next";
import LoginPageClient from "../_login-client";

export const metadata: Metadata = {
  title: "Log in | Invoice XD",
  description: "Log in to your Invoice XD account.",
};

export default function LoginPage() {
  return <LoginPageClient />;
}
