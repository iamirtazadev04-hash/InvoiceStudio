type Html2PdfFactory = any;
type Html2PdfOptions = Record<string, any>;

export type Html2PdfLoader = () => Promise<Html2PdfFactory>;

export function invoicePdfFilename(invoiceNumber: string): string {
  const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  return "Invoice-" + (safeNumber || "Draft") + ".pdf";
}

/**
 * Dynamically load html2pdf only in the browser action path, then capture the
 * rendered invoice element itself so PDF content stays tied to the live preview.
 */
export async function downloadInvoiceElement(
  element: HTMLElement,
  filename: string,
  loadHtml2Pdf: Html2PdfLoader = async () =>
    (await import("html2pdf.js")).default,
): Promise<void> {
  const html2pdf = await loadHtml2Pdf();
  const options: Html2PdfOptions = {
    margin: 0,
    filename,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: {
      backgroundColor: "#fffefa",
      scale: 2,
      useCORS: true,
      windowWidth: 794,
      windowHeight: 1123,
      scrollX: 0,
      scrollY: 0,
    },
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    pagebreak: {
      mode: ["css", "legacy"],
      avoid: [".itemsTable tbody tr", ".documentTotals > div"],
    },
  };

  await html2pdf().set(options).from(element).save(filename);
}
