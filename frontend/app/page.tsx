import type { Metadata } from "next";
import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import Stats from "../components/landing/Stats";
import CorePillars from "../components/landing/CorePillars";
import OneInvoice from "../components/landing/OneInvoice";
import Faq from "../components/landing/Faq";
import CtaBanner from "../components/landing/CtaBanner";
import Footer from "../components/landing/Footer";

export const metadata: Metadata = {
  title: "Invoice Studio | Create invoices free",
  description:
    "Create an invoice without an account. See totals update live, preview the A4 document, then download a PDF or open a message draft.",
};

export default function HomePage() {
  return (
    <div className="landing-frame">
      <Navbar />
      <main className="landing-main">
        <Hero />
        <Stats />
        <OneInvoice />
        <CorePillars />
        <Faq />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
}
