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
  jsPDF: { unit: "mm"; format: "a4" | [number, number]; orientation: "portrait" };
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
  pageSize?: "a4" | "minimal" | "studio" | "essential" | "executive";
};

type InvoicePdfExportArgument = Html2PdfLoader | InvoicePdfExportOptions;

const DEFAULT_PDF_BACKGROUND = "#fffefa";

const defaultHtml2PdfLoader: Html2PdfLoader = async () =>
  (await import("html2pdf.js")).default;

function resolveExportArgument(argument?: InvoicePdfExportArgument): {
  backgroundColor: string;
  loader: Html2PdfLoader;
  pageSize: "a4" | "minimal" | "studio" | "essential" | "executive";
} {
  if (typeof argument === "function") {
    return { backgroundColor: DEFAULT_PDF_BACKGROUND, loader: argument, pageSize: "a4" };
  }
  return {
    backgroundColor: argument?.backgroundColor ?? DEFAULT_PDF_BACKGROUND,
    loader: argument?.loader ?? defaultHtml2PdfLoader,
    pageSize: argument?.pageSize ?? "a4",
  };
}

export function invoicePdfFilename(invoiceNumber: string): string {
  const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  return "Invoice-" + (safeNumber || "Draft") + ".pdf";
}

function createPdfOptions(
  filename: string,
  backgroundColor: string = DEFAULT_PDF_BACKGROUND,
  pageSize: "a4" | "minimal" | "studio" | "essential" | "executive" = "a4",
): Html2PdfOptions {
  const isMinimalPage = pageSize === "minimal";
  const isStudioPage = pageSize === "studio";
  const isEssentialPage = pageSize === "essential";
  const isExecutivePage = pageSize === "executive";
  return {
    margin: 0,
    filename,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: {
      backgroundColor,
      scale: 3,
      useCORS: true,
      windowWidth: 794,
      windowHeight: isMinimalPage ? 834 : isStudioPage ? 778 : isEssentialPage ? 838 : isExecutivePage ? 891 : 1123,
      scrollX: 0,
      scrollY: 0,
    },
    jsPDF: {
      unit: "mm",
      format: isMinimalPage
        ? [210, 220.73]
        : isStudioPage
          ? [210, 205.8]
          : isEssentialPage
            ? [210, 221.7]
            : isExecutivePage
              ? [210, 235.7]
              : "a4",
      orientation: "portrait",
    },
    pagebreak: {
      mode: ["css"],
      avoid: [
        ".itemsTable tbody tr",
        ".documentTotals > div",
        ".documentFooter",
        ".minimalItem",
        ".minimalTotal",
        ".studioItem",
        ".studioSummary",
        ".studioTotal",
        ".essentialItem",
        ".essentialTotals",
        ".essentialGrandTotal",
        ".executiveItem",
        ".executiveTotal",
      ],
    },
  };
}

async function loadHtml2Pdf(
  loader: Html2PdfLoader,
): Promise<Html2PdfFactory> {
  return loader();
}

/** Pages already laid out as A4 sheets (gallery templates). */
function pagedSheets(element: HTMLElement): HTMLElement[] {
  return Array.from(element.querySelectorAll<HTMLElement>("[data-pdf-page=\"true\"]"));
}

/** Capture each A4 sheet separately so every PDF page matches one preview page exactly. */
async function createPagedPdf(pages: HTMLElement[], backgroundColor: string) {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  for (const [index, page] of pages.entries()) {
    const canvas = await html2canvas(page, {
      backgroundColor,
      scale: 3,
      useCORS: true,
      width: 794,
      height: 1123,
      windowWidth: 794,
      windowHeight: 1123,
      scrollX: 0,
      scrollY: 0,
    });
    if (index > 0) pdf.addPage("a4", "portrait");
    pdf.addImage(canvas.toDataURL("image/jpeg", 0.98), "JPEG", 0, 0, 210, 297);
  }
  return pdf;
}

/** Render a PDF blob from the same live preview element used by direct download. */
export async function createInvoicePdfBlob(
  element: HTMLElement,
  filename: string,
  argument?: InvoicePdfExportArgument,
): Promise<Blob> {
  const { backgroundColor, loader, pageSize } = resolveExportArgument(argument);
  const pages = pagedSheets(element);
  if (pages.length > 0) {
    return (await createPagedPdf(pages, "#ffffff")).output("blob");
  }
  const html2pdf = await loadHtml2Pdf(loader);
  return html2pdf()
    .set(createPdfOptions(filename, backgroundColor, pageSize))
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
  const { backgroundColor, loader, pageSize } = resolveExportArgument(argument);
  const pages = pagedSheets(element);
  if (pages.length > 0) {
    (await createPagedPdf(pages, "#ffffff")).save(filename);
    return;
  }
  const html2pdf = await loadHtml2Pdf(loader);
  await html2pdf()
    .set(createPdfOptions(filename, backgroundColor, pageSize))
    .from(element)
    .save(filename);
}
