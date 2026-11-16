import type { Metadata } from "next";
import ClientsDashboard from "../../../components/clients/ClientsDashboard";
import { publicSiteOrigin } from "../../../lib/seo";

export const metadata: Metadata = {
  title: "Clients | InvoiceStudio",
  description: "Good relationships start with the details. Manage your clients and view billing history.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/clients", publicSiteOrigin) }
    : undefined,
};

export default function ClientsPage() {
  return <ClientsDashboard />;
}
