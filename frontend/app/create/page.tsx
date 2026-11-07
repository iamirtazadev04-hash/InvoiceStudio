import type { Metadata } from "next";
import CreateInvoiceDashboard from "../../components/invoices/CreateInvoiceDashboard";
import { publicSiteOrigin } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Create Invoice | Invoice Studio",
  description: "Turn your work into a beautifully clear invoice.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/create", publicSiteOrigin) }
    : undefined,
};

export default function CreateInvoicePage() {
  return <CreateInvoiceDashboard />;
}

