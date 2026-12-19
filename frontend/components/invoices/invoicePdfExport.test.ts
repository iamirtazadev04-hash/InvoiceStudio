import { expect, test } from "playwright/test";
import {
  addPayNowLink,
  createInvoicePdfBlob,
  createPayQrDataUrl,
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

test("adds a Pay Now button with a linked QR code beside it on the last page", () => {
  const calls: Array<[string, unknown[]]> = [];
  const record = (name: string) => (...args: unknown[]) => {
    calls.push([name, args]);
  };
  const pdf = {
    internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
    getNumberOfPages: () => 2,
    setPage: record("setPage"),
    setFillColor: record("setFillColor"),
    setTextColor: record("setTextColor"),
    setFont: record("setFont"),
    setFontSize: record("setFontSize"),
    roundedRect: record("roundedRect"),
    text: record("text"),
    link: record("link"),
    addImage: record("addImage"),
  };
  addPayNowLink(pdf, "https://invoicexd.com/public/token?pay=1", "data:image/png;base64,AAA");

  expect(calls[0]).toEqual(["setPage", [2]]);
  const button = calls.find(([name]) => name === "roundedRect")![1] as number[];
  const image = calls.find(([name]) => name === "addImage")![1] as [string, string, number, number, number, number];
  expect(image[0]).toBe("data:image/png;base64,AAA");
  // QR sits to the right of the button, inside the page, and the pair is centred.
  expect(image[2]).toBeGreaterThan(button[0] + button[2]);
  expect(image[2] + image[4]).toBeLessThanOrEqual(210);
  expect(image[3] + image[5]).toBeLessThanOrEqual(297);
  expect(button[0] + (image[2] + image[4] - button[0]) / 2).toBeCloseTo(105, 5);
  const links = calls.filter(([name]) => name === "link").map(([, args]) => (args[4] as { url: string }).url);
  expect(links).toEqual(["https://invoicexd.com/public/token?pay=1", "https://invoicexd.com/public/token?pay=1"]);
});

test("draws only the button when no QR code is available", () => {
  const names: string[] = [];
  const noop = (name: string) => () => {
    names.push(name);
  };
  addPayNowLink(
    {
      internal: { pageSize: { getWidth: () => 210, getHeight: () => 297 } },
      getNumberOfPages: () => 1,
      setPage: noop("setPage"),
      setFillColor: noop("setFillColor"),
      setTextColor: noop("setTextColor"),
      setFont: noop("setFont"),
      setFontSize: noop("setFontSize"),
      roundedRect: noop("roundedRect"),
      text: noop("text"),
      link: noop("link"),
      addImage: noop("addImage"),
    },
    "https://invoicexd.com/public/token?pay=1",
  );
  expect(names).not.toContain("addImage");
  expect(names.filter((name) => name === "link")).toHaveLength(1);
});

test("creates a PNG QR data URL for a payment link", async () => {
  const dataUrl = await createPayQrDataUrl("https://invoicexd.com/public/token?pay=1");
  expect(dataUrl?.startsWith("data:image/png;base64,")).toBe(true);
});
