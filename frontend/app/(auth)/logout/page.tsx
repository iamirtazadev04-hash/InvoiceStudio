import type { Metadata } from "next";
import LogoutPageClient from "./_logout-client";

export const metadata: Metadata = {
  title: "Signed out | Invoice XD",
  description: "You have signed out of Invoice XD.",
};

export default function LogoutPage() {
  return <LogoutPageClient />;
}
