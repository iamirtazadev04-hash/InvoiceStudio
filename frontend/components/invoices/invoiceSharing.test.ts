import { expect, test } from "playwright/test";
import { calculateInvoice } from "../../lib/invoice/calculations";
import { createInitialInvoiceBuilderState } from "./invoiceBuilderState";
import {
  createEmailShareUrl,
  createInvoiceShareContent,
  createWhatsAppShareUrl,
  shareInvoiceWithWebApi,
  type WebShareApi,
} from "./invoiceSharing";

function getExampleInvoice() {
  const invoice = createInitialInvoiceBuilderState().invoice;
  invoice.invoiceNumber = "INV 2042";
  invoice.sender.name = "North Studio";
  invoice.client.name = "Taylor Client";
  invoice.client.email = "taylor@example.test";
  invoice.issuedAt = "2026-11-01";
  invoice.dueAt = "2026-11-30";
  invoice.items = [
    { id: "item-1", description: "Design work", quantity: "2", unitPrice: "75" },
  ];
  invoice.taxRate = "0.1";
  invoice.shippingAmount = "5";
  invoice.paidAmount = "20";
  const calculation = calculateInvoice(invoice);
  return { invoice, calculation };
}

test("builds current invoice details and totals for sharing", () => {
  const { invoice, calculation } = getExampleInvoice();
  const content = createInvoiceShareContent(invoice, calculation);

  expect(content.subject).toBe("Invoice INV 2042 from North Studio");
  expect(content.message).toContain("Hello Taylor Client");
  expect(content.message).toContain("Design work — Qty 2 × $75.00; line total $165.00");
  expect(content.message).toContain("Total: $170.00");
  expect(content.message).toContain("Balance due: $150.00");
});

test("creates official WhatsApp and email draft links with encoded latest content", () => {
  const { invoice, calculation } = getExampleInvoice();
  const whatsappUrl = new URL(createWhatsAppShareUrl(invoice, calculation));
  const emailUrl = createEmailShareUrl(invoice, calculation);

  expect(whatsappUrl.origin + whatsappUrl.pathname).toBe("https://wa.me/");
  expect(whatsappUrl.searchParams.get("text")).toContain("INV 2042");
  expect(emailUrl.startsWith("mailto:taylor%40example.test?")).toBe(true);
  expect(decodeURIComponent(emailUrl)).toContain("Design work");
  expect(decodeURIComponent(emailUrl)).toContain("Balance due: $150.00");
});

test("shares the generated PDF when supported and otherwise shares invoice details", async () => {
  const file = { name: "Invoice-INV-2042.pdf", type: "application/pdf" } as File;
  const sharedData: ShareData[] = [];
  let generated = 0;
  const createPdfFile = async () => {
    generated += 1;
    return file;
  };
  const withFile: WebShareApi = {
    canShare: (data) => Boolean(data?.files?.length),
    share: async (data) => {
      sharedData.push(data ?? {});
    },
  };

  expect(
    await shareInvoiceWithWebApi(withFile, "Invoice", "Invoice details", createPdfFile),
  ).toBe("shared-file");
  expect(sharedData[0]?.files?.[0]).toBe(file);
  expect(generated).toBe(1);

  const textOnly: WebShareApi = {
    canShare: () => false,
    share: async (data) => {
      sharedData.push(data ?? {});
    },
  };
  expect(
    await shareInvoiceWithWebApi(textOnly, "Invoice", "Invoice details", createPdfFile),
  ).toBe("shared-details");
  expect(sharedData[1]?.files).toBeUndefined();
  expect(sharedData[1]?.text).toBe("Invoice details");
});

test("reports unavailable and canceled native sharing without claiming a send", async () => {
  let generated = false;
  const createPdfFile = async () => {
    generated = true;
    return { name: "invoice.pdf", type: "application/pdf" } as File;
  };
  expect(await shareInvoiceWithWebApi(undefined, "Invoice", "Details", createPdfFile)).toBe(
    "unsupported",
  );
  expect(generated).toBe(false);

  const canceled: WebShareApi = {
    share: async () => {
      throw new DOMException("Share canceled", "AbortError");
    },
  };
  expect(await shareInvoiceWithWebApi(canceled, "Invoice", "Details", createPdfFile)).toBe(
    "canceled",
  );
});
