import { expect, test } from "playwright/test";
import {
  createInvoicePdfBlob,
  downloadInvoiceElement,
  invoicePdfFilename,
  type Html2PdfLoader,
} from "./invoicePdfExport";

test("exports the exact preview element with A4 dimensions and pagination rules", async () => {
  const element = {} as HTMLElement;
  let source: HTMLElement | undefined;
  let savedFilename = "";
  let options: Record<string, unknown> = {};
  const worker = {
    set(value: Record<string, unknown>) {
      options = value;
      return this;
    },
    from(value: HTMLElement) {
      source = value;
      return this;
    },
    save(value: string) {
      savedFilename = value;
      return Promise.resolve();
    },
  };
  const fakeLoader: Html2PdfLoader = async () =>
    (() => worker) as unknown as Awaited<ReturnType<Html2PdfLoader>>;

  await downloadInvoiceElement(
    element,
    invoicePdfFilename("INV-001"),
    fakeLoader,
  );

  expect(source).toBe(element);
  expect(savedFilename).toBe("Invoice-INV-001.pdf");
  expect(options).toMatchObject({
    margin: 0,
    filename: "Invoice-INV-001.pdf",
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    html2canvas: {
      scale: 3,
      backgroundColor: "#fffefa",
      windowWidth: 794,
      windowHeight: 1123,
    },
    pagebreak: {
      mode: ["css"],
      avoid: [
        ".itemsTable tbody tr",
        ".documentTotals > div",
        ".documentFooter",
        ".minimalItem",
        ".minimalTotal",
      ],
    },
  });
});

test("creates a stable and safe filename from an invoice number", () => {
  expect(invoicePdfFilename("INV / 001")).toBe("Invoice-INV-001.pdf");
  expect(invoicePdfFilename("")).toBe("Invoice-Draft.pdf");
});

test("creates a shareable PDF blob from the exact live preview using the download A4 settings", async () => {
  const element = {} as HTMLElement;
  const blob = new Blob(["pdf-preview"]);
  let source: HTMLElement | undefined;
  let outputType = "";
  let options: Record<string, unknown> = {};
  const worker = {
    set(value: Record<string, unknown>) {
      options = value;
      return this;
    },
    from(value: HTMLElement) {
      source = value;
      return this;
    },
    outputPdf(type: "blob") {
      outputType = type;
      return Promise.resolve(blob);
    },
  };
  const fakeLoader: Html2PdfLoader = async () =>
    (() => worker) as unknown as Awaited<ReturnType<Html2PdfLoader>>;

  const result = await createInvoicePdfBlob(
    element,
    "Invoice-INV-2042.pdf",
    fakeLoader,
  );

  expect(result).toBe(blob);
  expect(source).toBe(element);
  expect(outputType).toBe("blob");
  expect(options).toMatchObject({
    filename: "Invoice-INV-2042.pdf",
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    html2canvas: { scale: 3, windowWidth: 794, windowHeight: 1123 },
  });
});

test("uses the resolved invoice page colour as the PDF capture background", async () => {
  const element = {} as HTMLElement;
  const blob = new Blob(["themed-pdf"]);
  let options: Record<string, unknown> = {};
  const worker = {
    set(value: Record<string, unknown>) {
      options = value;
      return this;
    },
    from() {
      return this;
    },
    outputPdf() {
      return Promise.resolve(blob);
    },
  };
  const fakeLoader: Html2PdfLoader = async () =>
    (() => worker) as unknown as Awaited<ReturnType<Html2PdfLoader>>;

  const result = await createInvoicePdfBlob(element, "themed.pdf", {
    backgroundColor: "#EDE7DC",
    loader: fakeLoader,
  });

  expect(result).toBe(blob);
  expect(options).toMatchObject({
    html2canvas: { backgroundColor: "#EDE7DC" },
  });
});
