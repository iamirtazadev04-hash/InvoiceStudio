import PublicInvoiceView from "../../../components/invoices/PublicInvoiceView";

export default async function PublicInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const [{ token }, query] = await Promise.all([params, searchParams]);
  // Links sent by WhatsApp, SMS and email end in ?pdf=1 and open straight to the PDF.
  return <PublicInvoiceView token={token} openPdf={query.pdf === "1"} />;
}
