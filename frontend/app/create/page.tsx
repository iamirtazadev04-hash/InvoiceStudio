import type { Metadata } from "next";
import { Suspense } from "react";
import CreateInvoiceDashboard from "../../components/invoices/CreateInvoiceDashboard";
import { publicSiteOrigin } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Create Invoice | InvoiceStudio",
  description: "Turn your work into a beautifully clear invoice.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/create", publicSiteOrigin) }
    : undefined,
};

export default function CreateInvoicePage() {
  return (
    <Suspense
      fallback={
        <div
          role="status"
          style={{
            display: "flex",
            minHeight: "100dvh",
            alignItems: "center",
            justifyContent: "center",
            background: "#141312",
            color: "#b8aea1",
            fontFamily: "var(--font-archivo, Arial), Arial, sans-serif",
            fontSize: 13,
          }}
        >
          Preparing invoice editor...
        </div>
      }
    >
      <CreateInvoiceDashboard />
    </Suspense>
  );
}

