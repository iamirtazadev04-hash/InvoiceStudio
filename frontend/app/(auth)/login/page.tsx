import type { Metadata } from "next";
import LoginForm from "../../../components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Log in | Invoice XD",
  description: "Log in to your Invoice XD account.",
};

export default function LoginPage() {
  return <LoginForm />;
}
