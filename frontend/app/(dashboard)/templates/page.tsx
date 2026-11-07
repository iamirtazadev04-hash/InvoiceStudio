import type { Metadata } from "next";
import TemplatesDashboard from "../../../components/templates/TemplatesDashboard";
import { publicSiteOrigin } from "../../../lib/seo";

export const metadata: Metadata = {
  title: "Templates | Invoice Studio",
  description: "Make every invoice feel like your business. Choose from professional invoice templates.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/templates", publicSiteOrigin) }
    : undefined,
};

export default function TemplatesPage() {
  return <TemplatesDashboard />;
}
