import type { Metadata, Viewport } from "next";
import LandingPage from "../components/landing-xd/LandingPage";

export const metadata: Metadata = {
  title: "Invoice XD: free invoices, ready in 60 seconds",
  description: "Pick a template, put your name on it and send a finished invoice by WhatsApp, email or PDF.",
};

// The landing page pads for the phone's home-indicator area (env(safe-area-inset-bottom)).
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function HomePage() {
  return <LandingPage />;
}
