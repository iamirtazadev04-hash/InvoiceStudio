import type { Metadata } from "next";
import { Suspense } from "react";
import CreateInvoiceRoute from "../../components/invoices/CreateInvoiceRoute";
import { CreateInvoiceSkeleton } from "../../components/ui/Skeleton";
import { publicSiteOrigin } from "../../lib/seo";

export const metadata: Metadata = {
  title: "Create Invoice | Invoice XD",
  description: "Turn your work into a beautifully clear invoice.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/create", publicSiteOrigin) }
    : undefined,
};

export default function CreateInvoicePage() {
  return (
    <Suspense fallback={<CreateInvoiceSkeleton />}>
      <CreateInvoiceRoute />
    </Suspense>
  );
}

