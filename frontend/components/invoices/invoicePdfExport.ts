type Html2PdfOptions = {
  margin: number;
  filename: string;
  image: { type: "jpeg"; quality: number };
  html2canvas: {
    backgroundColor: string;
    scale: number;
    useCORS: boolean;
    windowWidth: number;
    windowHeight: number;
    scrollX: number;
    scrollY: number;
  };
  jsPDF: { unit: "mm"; format: "a4"; orientation: "portrait" };
  pagebreak: { mode: Array<"avoid-all" | "css" | "legacy">; avoid: string[] };
};

type Html2PdfWorker = {
  set(options: Html2PdfOptions): Html2PdfWorker;
  from(element: HTMLElement): Html2PdfWorker;
  outputPdf(type: "blob"): Promise<Blob>;
  save(filename?: string): Promise<unknown>;
};

type Html2PdfFactory = () => Html2PdfWorker;

export type Html2PdfLoader = () => Promise<Html2PdfFactory>;

export function invoicePdfFilename(invoiceNumber: string): string {
  const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  return "Invoice-" + (safeNumber || "Draft") + ".pdf";
}

function createPdfOptions(filename: string): Html2PdfOptions {
  return {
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
      mode: ["avoid-all", "css", "legacy"],
      avoid: [".itemsTable tbody tr", ".documentTotals > div", ".documentFooter"],
    },
  };
}

async function loadHtml2Pdf(
  loader: Html2PdfLoader,
): Promise<Html2PdfFactory> {
  return loader();
}

/** Render a PDF blob from the same live preview element used by direct download. */
export async function createInvoicePdfBlob(
  element: HTMLElement,
  filename: string,
  loader: Html2PdfLoader = async () => (await import("html2pdf.js")).default,
): Promise<Blob> {
  const html2pdf = await loadHtml2Pdf(loader);
  return html2pdf()
    .set(createPdfOptions(filename))
    .from(element)
    .outputPdf("blob");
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
  await html2pdf().set(createPdfOptions(filename)).from(element).save(filename);
}
