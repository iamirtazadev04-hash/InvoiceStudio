# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: components\invoices\invoicePdfExport.test.ts >> creates a shareable PDF blob from the exact live preview using the download A4 settings
- Location: components\invoices\invoicePdfExport.test.ts:69:5

# Error details

```
TypeError: element.querySelectorAll is not a function
```

# Test source

```ts
  100 |   const x = (pdf.internal.pageSize.getWidth() - groupWidth) / 2;
  101 |   const rowHeight = qrDataUrl ? qrSize : buttonHeight;
  102 |   const rowY = pdf.internal.pageSize.getHeight() - rowHeight - 2;
  103 |   const buttonY = rowY + (rowHeight - buttonHeight) / 2;
  104 |   pdf.setFillColor(23, 22, 21);
  105 |   pdf.roundedRect(x, buttonY, buttonWidth, buttonHeight, 4, 4, "F");
  106 |   pdf.setTextColor(241, 237, 230);
  107 |   pdf.setFont("helvetica", "bold");
  108 |   pdf.setFontSize(10);
  109 |   pdf.text("Pay Now", x + buttonWidth / 2, buttonY + buttonHeight / 2, { align: "center", baseline: "middle" });
  110 |   pdf.link(x, buttonY, buttonWidth, buttonHeight, { url: payUrl });
  111 |   if (qrDataUrl) {
  112 |     const qrX = x + buttonWidth + gap;
  113 |     pdf.addImage(qrDataUrl, "PNG", qrX, rowY, qrSize, qrSize);
  114 |     pdf.link(qrX, rowY, qrSize, qrSize, { url: payUrl });
  115 |   }
  116 | }
  117 | 
  118 | async function html2pdfWorker(
  119 |   html2pdf: Html2PdfFactory,
  120 |   element: HTMLElement,
  121 |   options: Html2PdfOptions,
  122 |   payUrl?: string,
  123 | ): Promise<Html2PdfWorker> {
  124 |   const worker = html2pdf().set(options).from(element);
  125 |   if (!payUrl) return worker;
  126 |   const withPdf = worker.toPdf();
  127 |   addPayNowLink(await withPdf.get("pdf"), payUrl, await createPayQrDataUrl(payUrl));
  128 |   return withPdf;
  129 | }
  130 | 
  131 | export function invoicePdfFilename(invoiceNumber: string): string {
  132 |   const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  133 |   return "Invoice-" + (safeNumber || "Draft") + ".pdf";
  134 | }
  135 | 
  136 | function createPdfOptions(
  137 |   filename: string,
  138 |   backgroundColor: string = DEFAULT_PDF_BACKGROUND,
  139 |   pageSize: "a4" | "minimal" | "studio" | "essential" | "executive" = "a4",
  140 | ): Html2PdfOptions {
  141 |   const isMinimalPage = pageSize === "minimal";
  142 |   const isStudioPage = pageSize === "studio";
  143 |   const isEssentialPage = pageSize === "essential";
  144 |   const isExecutivePage = pageSize === "executive";
  145 |   return {
  146 |     margin: 0,
  147 |     filename,
  148 |     image: { type: "jpeg", quality: 0.98 },
  149 |     html2canvas: {
  150 |       backgroundColor,
  151 |       scale: 3,
  152 |       useCORS: true,
  153 |       windowWidth: 794,
  154 |       windowHeight: isMinimalPage ? 834 : isStudioPage ? 778 : isEssentialPage ? 838 : isExecutivePage ? 891 : 1123,
  155 |       scrollX: 0,
  156 |       scrollY: 0,
  157 |     },
  158 |     jsPDF: {
  159 |       unit: "mm",
  160 |       format: isMinimalPage
  161 |         ? [210, 220.73]
  162 |         : isStudioPage
  163 |           ? [210, 205.8]
  164 |           : isEssentialPage
  165 |             ? [210, 221.7]
  166 |             : isExecutivePage
  167 |               ? [210, 235.7]
  168 |               : "a4",
  169 |       orientation: "portrait",
  170 |     },
  171 |     pagebreak: {
  172 |       mode: ["css"],
  173 |       avoid: [
  174 |         ".itemsTable tbody tr",
  175 |         ".documentTotals > div",
  176 |         ".documentFooter",
  177 |         ".minimalItem",
  178 |         ".minimalTotal",
  179 |         ".studioItem",
  180 |         ".studioSummary",
  181 |         ".studioTotal",
  182 |         ".essentialItem",
  183 |         ".essentialTotals",
  184 |         ".essentialGrandTotal",
  185 |         ".executiveItem",
  186 |         ".executiveTotal",
  187 |       ],
  188 |     },
  189 |   };
  190 | }
  191 | 
  192 | async function loadHtml2Pdf(
  193 |   loader: Html2PdfLoader,
  194 | ): Promise<Html2PdfFactory> {
  195 |   return loader();
  196 | }
  197 | 
  198 | /** Pages already laid out as A4 sheets (gallery templates). */
  199 | function pagedSheets(element: HTMLElement): HTMLElement[] {
> 200 |   return Array.from(element.querySelectorAll<HTMLElement>("[data-pdf-page=\"true\"]"));
      |                             ^ TypeError: element.querySelectorAll is not a function
  201 | }
  202 | 
  203 | /** Capture each A4 sheet separately so every PDF page matches one preview page exactly. */
  204 | async function createPagedPdf(pages: HTMLElement[], backgroundColor: string, payUrl?: string) {
  205 |   const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
  206 |     import("html2canvas"),
  207 |     import("jspdf"),
  208 |   ]);
  209 |   const pdf = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  210 |   for (const [index, page] of pages.entries()) {
  211 |     const canvas = await html2canvas(page, {
  212 |       backgroundColor,
  213 |       scale: 3,
  214 |       useCORS: true,
  215 |       width: 794,
  216 |       height: 1123,
  217 |       windowWidth: 794,
  218 |       windowHeight: 1123,
  219 |       scrollX: 0,
  220 |       scrollY: 0,
  221 |     });
  222 |     if (index > 0) pdf.addPage("a4", "portrait");
  223 |     pdf.addImage(canvas.toDataURL("image/jpeg", 0.98), "JPEG", 0, 0, 210, 297);
  224 |   }
  225 |   if (payUrl) addPayNowLink(pdf as unknown as PdfDocument, payUrl, await createPayQrDataUrl(payUrl));
  226 |   return pdf;
  227 | }
  228 | 
  229 | /** Render a PDF blob from the same live preview element used by direct download. */
  230 | export async function createInvoicePdfBlob(
  231 |   element: HTMLElement,
  232 |   filename: string,
  233 |   argument?: InvoicePdfExportArgument,
  234 | ): Promise<Blob> {
  235 |   const { backgroundColor, loader, pageSize, payUrl } = resolveExportArgument(argument);
  236 |   const pages = pagedSheets(element);
  237 |   if (pages.length > 0) {
  238 |     return (await createPagedPdf(pages, "#ffffff", payUrl)).output("blob");
  239 |   }
  240 |   const html2pdf = await loadHtml2Pdf(loader);
  241 |   const worker = await html2pdfWorker(html2pdf, element, createPdfOptions(filename, backgroundColor, pageSize), payUrl);
  242 |   return worker.outputPdf("blob");
  243 | }
  244 | 
  245 | /**
  246 |  * Dynamically load html2pdf only in the browser action path, then capture the
  247 |  * rendered invoice element itself so PDF content stays tied to the live preview.
  248 |  */
  249 | export async function downloadInvoiceElement(
  250 |   element: HTMLElement,
  251 |   filename: string,
  252 |   argument?: InvoicePdfExportArgument,
  253 | ): Promise<void> {
  254 |   const { backgroundColor, loader, pageSize, payUrl } = resolveExportArgument(argument);
  255 |   const pages = pagedSheets(element);
  256 |   if (pages.length > 0) {
  257 |     (await createPagedPdf(pages, "#ffffff", payUrl)).save(filename);
  258 |     return;
  259 |   }
  260 |   const html2pdf = await loadHtml2Pdf(loader);
  261 |   const worker = await html2pdfWorker(html2pdf, element, createPdfOptions(filename, backgroundColor, pageSize), payUrl);
  262 |   await worker.save(filename);
  263 | }
  264 | 
```