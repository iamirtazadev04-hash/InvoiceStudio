import type { Metadata } from "next";
import HelpDashboard from "../../../components/help/HelpDashboard";
import { publicSiteOrigin } from "../../../lib/seo";

export const metadata: Metadata = {
  title: "Help & Support | Invoice Studio",
  description: "A little guidance, whenever you need it. Browse guides, documentation, and contact support.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/help", publicSiteOrigin) }
    : undefined,
};

export default function HelpPage() {
  return <HelpDashboard />;
}
