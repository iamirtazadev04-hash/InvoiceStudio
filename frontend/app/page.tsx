import Navbar from "../components/landing/Navbar";
import Hero from "../components/landing/Hero";
import Stats from "../components/landing/Stats";
import CorePillars from "../components/landing/CorePillars";
import OneInvoice from "../components/landing/OneInvoice";
import TemplateGallery from "../components/landing/TemplateGallery";
import Faq from "../components/landing/Faq";
import CtaBanner from "../components/landing/CtaBanner";
import Footer from "../components/landing/Footer";

export default function HomePage() {
  return (
    <div className="landing-frame">
      <Navbar />
      <main className="landing-main">
        <Hero />
        <Stats />
        <CorePillars />
        <OneInvoice />
        <TemplateGallery />
        <Faq />
        <CtaBanner />
      </main>
      <Footer />
    </div>
  );
}
