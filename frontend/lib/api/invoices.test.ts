import { expect, test } from "playwright/test";
import {
  isInvoiceSummary,
  serializeCreateInvoiceInput,
  type CreateInvoiceInput,
  type InvoiceSummary,
} from "./invoices";

const legacySummary: InvoiceSummary = {
  id: "inv_1",
  invoiceNumber: "INV-2026-000001",
  status: "DRAFT",
  currency: "USD",
  clientName: "Acme",
  totalAmount: "100.00",
  balanceDue: "100.00",
  issuedAt: "2026-11-09T00:00:00.000Z",
  dueAt: "2026-12-09T00:00:00.000Z",
};

const legacyInput: CreateInvoiceInput = {
  currency: "USD",
  dueAt: "2026-12-09T00:00:00.000Z",
  items: [{ description: "Design", quantity: 1, unitPrice: 100 }],
};

test("legacy invoice summaries remain valid without branding", () => {
  expect(isInvoiceSummary(legacySummary)).toBe(true);
});

test("invoice summaries accept optional branding fields", () => {
  expect(
    isInvoiceSummary({
      ...legacySummary,
      templateKey: "minimal",
      fontKey: "editorial",
      accentColor: "#6366F1",
    }),
  ).toBe(true);
});

test("legacy create payloads omit branding keys", () => {
  const body = JSON.parse(serializeCreateInvoiceInput(legacyInput));
  expect(body).not.toHaveProperty("templateKey");
  expect(body).not.toHaveProperty("fontKey");
  expect(body).not.toHaveProperty("accentColor");
});

test("create payloads serialize supplied branding fields", () => {
  const body = JSON.parse(
    serializeCreateInvoiceInput({
      ...legacyInput,
      templateKey: "classic",
      fontKey: "studio",
      accentColor: "#F7F2E9",
    }),
  );
  expect(body.templateKey).toBe("classic");
  expect(body.fontKey).toBe("studio");
  expect(body.accentColor).toBe("#F7F2E9");
});
