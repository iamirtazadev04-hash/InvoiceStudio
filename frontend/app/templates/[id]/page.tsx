import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Navbar from "../../../components/landing/Navbar";
import Footer from "../../../components/landing/Footer";
import LandingMotion from "../../../components/landing/LandingMotion";
import UseTemplate from "../../../components/templates/UseTemplate";
import { LISTED_GALLERY_TEMPLATES } from "../../../lib/invoice/galleryTemplates";

type Params = Promise<{ id: string }>;

function findTemplate(id: string) {
  return LISTED_GALLERY_TEMPLATES.find((template) => template.id === id);
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const template = findTemplate((await params).id);
  return { title: template ? `${template.name} Invoice Template | Invoice XD` : "Template not found" };
}

export default async function UseTemplatePage({ params }: { params: Params }) {
  const template = findTemplate((await params).id);
  if (!template) notFound();

  return (
    <LandingMotion>
      <div className="landing-frame" style={{ display: "flex", flexDirection: "column", minHeight: "100vh" }}>
        <Navbar />
        <UseTemplate
          name={template.name}
          layout={template.layout}
          primary={template.primary}
          secondary={template.secondary}
          font={template.font}
        />
        <Footer />
      </div>
    </LandingMotion>
  );
}
