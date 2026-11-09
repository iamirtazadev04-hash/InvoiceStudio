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

export type InvoicePdfExportOptions = {
  backgroundColor?: string;
  loader?: Html2PdfLoader;
};

type InvoicePdfExportArgument = Html2PdfLoader | InvoicePdfExportOptions;

const DEFAULT_PDF_BACKGROUND = "#fffefa";

const defaultHtml2PdfLoader: Html2PdfLoader = async () =>
  (await import("html2pdf.js")).default;

function resolveExportArgument(argument?: InvoicePdfExportArgument): {
  backgroundColor: string;
  loader: Html2PdfLoader;
} {
  if (typeof argument === "function") {
    return { backgroundColor: DEFAULT_PDF_BACKGROUND, loader: argument };
  }
  return {
    backgroundColor: argument?.backgroundColor ?? DEFAULT_PDF_BACKGROUND,
    loader: argument?.loader ?? defaultHtml2PdfLoader,
  };
}

export function invoicePdfFilename(invoiceNumber: string): string {
  const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  return "Invoice-" + (safeNumber || "Draft") + ".pdf";
}

function createPdfOptions(
  filename: string,
  backgroundColor: string = DEFAULT_PDF_BACKGROUND,
): Html2PdfOptions {
  return {
    margin: 0,
    filename,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: {
      backgroundColor,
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
  argument?: InvoicePdfExportArgument,
): Promise<Blob> {
  const { backgroundColor, loader } = resolveExportArgument(argument);
  const html2pdf = await loadHtml2Pdf(loader);
  return html2pdf()
    .set(createPdfOptions(filename, backgroundColor))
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
  argument?: InvoicePdfExportArgument,
): Promise<void> {
  const { backgroundColor, loader } = resolveExportArgument(argument);
  const html2pdf = await loadHtml2Pdf(loader);
  await html2pdf()
    .set(createPdfOptions(filename, backgroundColor))
    .from(element)
    .save(filename);
}
