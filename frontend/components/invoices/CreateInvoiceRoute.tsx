"use client";

import { useSearchParams } from "next/navigation";
import CreateInvoiceDashboard from "./CreateInvoiceDashboard";
import InvoiceBuilder from "./InvoiceBuilder";

export default function CreateInvoiceRoute() {
  const searchParams = useSearchParams() ?? new URLSearchParams();

  // Existing dashboard edit and download links keep their authenticated editor.
  if (searchParams.has("id")) return <CreateInvoiceDashboard />;
  return <InvoiceBuilder />;
}
