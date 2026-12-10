import type { Metadata } from "next";
import TemplatesDashboard from "../../../components/templates/TemplatesDashboard";

// The signed-in Templates page. /templates stays the public gallery.
export const metadata: Metadata = { title: "Templates | Invoice XD" };

export default function MyTemplatesPage() {
  return <TemplatesDashboard />;
}
