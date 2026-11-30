import { expect, test } from "playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { calculateInvoice } from "../../lib/invoice/calculations";
import {
  createInitialInvoiceBuilderState,
  invoiceBuilderReducer,
} from "./invoiceBuilderState";
import { createInvoicePreviewModel } from "./invoicePreviewModel";

function getPreview(state: ReturnType<typeof createInitialInvoiceBuilderState>) {
  const invoice = state.invoice;
  const calculation = calculateInvoice({
    items: invoice.items,
    taxRate: invoice.taxRate,
    discountType: invoice.discountType,
    discountValue: invoice.discountValue,
    shippingAmount: invoice.shippingAmount,
    paidAmount: invoice.paidAmount,
  });

  return createInvoicePreviewModel(invoice, calculation);
}

test("preview model follows current sender, client, and invoice fields", () => {
  let state = createInitialInvoiceBuilderState();
  state = invoiceBuilderReducer(state, {
    type: "sender.patch",
    patch: {
      name: "Studio North",
      email: "billing@north.example",
      phone: "+1 555 0100",
      address: "12 North Street\nNew York, NY",
    },
  });
  state = invoiceBuilderReducer(state, {
    type: "client.patch",
    patch: {
      name: "Taylor Client",
      email: "taylor@example.test",
      phone: "+1 555 0199",
      address: "45 Client Road\nBoston, MA",
    },
  });
  state = invoiceBuilderReducer(state, {
    type: "invoice.patch",
    patch: {
      invoiceNumber: "INV-2042",
      issuedAt: "2026-11-01",
      dueAt: "2026-11-30",
      currency: "PKR",
      discountType: "PERCENTAGE",
      discountValue: "10",
      taxRate: "0.18",
      shippingAmount: "500",
      paidAmount: "1000",
    },
  });

  const preview = getPreview(state);

  expect(preview).toMatchObject({
    invoiceNumber: "INV-2042",
    issuedAt: "2026-11-01",
    dueAt: "2026-11-30",
    currency: "PKR",
    sender: state.invoice.sender,
    client: state.invoice.client,
    discountType: "PERCENTAGE",
    discountValue: "10",
  });
});

test("preview items follow additions, edits, removals, and shared totals", () => {
  let state = createInitialInvoiceBuilderState();
  state = invoiceBuilderReducer(state, {
    type: "item.patch",
    id: "item-1",
    patch: { description: "Consulting", quantity: "2", unitPrice: "100" },
  });
  state = invoiceBuilderReducer(state, { type: "item.add" });
  state = invoiceBuilderReducer(state, {
    type: "item.patch",
    id: "item-2",
    patch: { description: "Research", quantity: "1", unitPrice: "50" },
  });
  state = invoiceBuilderReducer(state, {
    type: "invoice.patch",
    patch: {
      discountType: "FIXED",
      discountValue: "10",
      taxRate: "0.1",
      shippingAmount: "5",
      paidAmount: "14",
    },
  });

  const preview = getPreview(state);
  expect(preview.items.map((item) => [item.description, item.amount])).toEqual([
    ["Consulting", 200],
    ["Research", 50],
  ]);
  expect(preview).toMatchObject({
    subtotal: 250,
    discountAmount: 10,
    taxAmount: 24,
    shippingAmount: 5,
    totalAmount: 269,
    paidAmount: 14,
    remainingBalance: 255,
  });

  state = invoiceBuilderReducer(state, { type: "item.remove", id: "item-1" });
  expect(getPreview(state).items.map((item) => item.description)).toEqual([
    "Research",
  ]);
});

test("preview data preserves long addresses and item descriptions for print wrapping", () => {
  const longDescription = "Custom installation service ".repeat(24);
  const longAddress = "Suite 1200, Central Business District\n".repeat(14);
  let state = createInitialInvoiceBuilderState();
  state = invoiceBuilderReducer(state, {
    type: "sender.patch",
    patch: { name: "North Studio", address: longAddress },
  });
  state = invoiceBuilderReducer(state, {
    type: "item.patch",
    id: "item-1",
    patch: { description: longDescription, quantity: "1", unitPrice: "15" },
  });

  const preview = getPreview(state);
  expect(preview.sender.address).toBe(longAddress);
  expect(preview.items[0]?.description).toBe(longDescription);
});

test("preview stylesheet sets responsive A4 dimensions and paginates long invoices", () => {
  const stylesheet = readFileSync(
    resolve(process.cwd(), "components/invoices/InvoicePreview.module.css"),
    "utf8",
  );

  expect(stylesheet).toContain("width: 210mm;");
  expect(stylesheet).toContain("min-height: 297mm;");
  expect(stylesheet).toContain("size: A4;");
  expect(stylesheet).toContain("break-inside: avoid;");
  expect(stylesheet).toContain("min-height: auto !important;");
  expect(stylesheet).toContain(".paper.pdfExport .documentTotals > div,");
  expect(stylesheet).toContain("overflow-wrap: anywhere;");
  expect(stylesheet).toContain("background: var(--invoice-page-bg, #fffefa);");
  expect(stylesheet).toContain(
    'font-family: var(--invoice-body, "Archivo", Arial, sans-serif);',
  );
});
