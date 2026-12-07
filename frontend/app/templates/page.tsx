import type { Metadata } from "next";
import Navbar from "../../components/landing/Navbar";
import Footer from "../../components/landing/Footer";
import PublicTemplateGallery from "../../components/templates/PublicTemplateGallery";

export const metadata: Metadata = {
  title: "Free Invoice Templates | Invoice XD",
  description: "Browse free professional invoice templates and customize them for your business.",
};

export default function TemplatesPage() {
  return (
    <div className="landing-frame">
      <Navbar />
      <PublicTemplateGallery />
      <Footer />
    </div>
  );
}
