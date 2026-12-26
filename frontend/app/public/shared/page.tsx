import type { Metadata } from "next";
import SharedInvoiceView from "./SharedInvoiceView";

export const metadata: Metadata = {
  title: "Invoice | Invoice XD",
  robots: { index: false },
};

export default function SharedInvoicePage() {
  return <SharedInvoiceView />;
}
