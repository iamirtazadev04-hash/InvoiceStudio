import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import Stats from "../components/landing/Stats";
import InvoiceBuilderShowcase from "../components/landing/InvoiceBuilderShowcase";
import CorePillars from "../components/landing/CorePillars";
import OneInvoice from "../components/landing/OneInvoice";
import MoneyInOut from "../components/landing/MoneyInOut";
import TemplateGallery from "../components/landing/TemplateGallery";
import Faq from "../components/landing/Faq";
import CtaBanner from "../components/landing/CtaBanner";
import Footer from "../components/landing/Footer";
import LandingMotion from "../components/landing/LandingMotion";
import PageLoadOverlay from "../components/ui/PageLoadOverlay";

export default function HomePage() {
  return (
    <LandingMotion>
      <PageLoadOverlay />
      <div className="landing-frame">
        <Navbar />
        <main className="landing-main">
          <Hero />
          <Stats />
          <InvoiceBuilderShowcase />
          <CorePillars />
          <OneInvoice />
          <MoneyInOut />
          <TemplateGallery />
          <Faq />
          <CtaBanner />
        </main>
        <Footer />
      </div>
    </LandingMotion>
  );
}
