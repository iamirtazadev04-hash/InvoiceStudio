import type { Metadata } from "next";
import PublicInvoiceView from "../../../components/invoices/PublicInvoiceView";
import {
  fetchInvoiceForPreview,
  previewAmount,
  previewBusinessName,
  previewDueDate,
} from "../../../lib/invoice/publicShare";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ token: string }>;
}): Promise<Metadata> {
  const { token } = await params;
  const invoice = await fetchInvoiceForPreview(token);
  if (!invoice) {
    return {
      title: "Invoice | Invoice XD",
      openGraph: { title: "Your invoice", description: "Tap to view and download your invoice.", type: "website", siteName: "Invoice XD" },
    };
  }
  const business = previewBusinessName(invoice);
  const due = previewDueDate(invoice);
  const title = `Invoice ${invoice.invoiceNumber} from ${business}`;
  const description = `${previewAmount(invoice)}${due ? ` due ${due}` : ""}. Tap to view and download your invoice.`;
  return {
    title,
    description,
    openGraph: { title, description, type: "website", siteName: "Invoice XD" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function PublicInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  // Links sent by WhatsApp, SMS and email end in ?pdf=1 and open straight to the PDF.
  return (
    <PublicInvoiceView
      token={token}
      openPdf={query.pdf === "1"}
      startPayment={query.pay === "1"}
      paymentResult={typeof query.payment === "string" ? query.payment : undefined}
    />
  );
}
