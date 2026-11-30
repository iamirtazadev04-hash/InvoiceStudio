import type { Metadata } from "next";
import TemplatesDashboard from "../../../components/templates/TemplatesDashboard";

export const metadata: Metadata = { title: "Templates | Invoice XD" };

export default function TemplatesPage() {
  return <TemplatesDashboard />;
}
