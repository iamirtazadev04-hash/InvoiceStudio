import { expect, test } from "playwright/test";
import {
  getInvoiceRequestErrorMessage,
  isInvoiceSummary,
  serializeCreateInvoiceInput,
  serializeInvoiceInput,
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

test("create payloads omit frontend-only branding fields", () => {
  const body = JSON.parse(
    serializeCreateInvoiceInput({
      ...legacyInput,
      templateKey: "classic",
      fontKey: "studio",
      accentColor: "#F7F2E9",
      brandTagline: "Premium studio",
    }),
  );
  expect(body).not.toHaveProperty("templateKey");
  expect(body).not.toHaveProperty("fontKey");
  expect(body).not.toHaveProperty("accentColor");
  expect(body).not.toHaveProperty("brandTagline");
  expect(body.currency).toBe("USD");
});

test("update payloads omit frontend-only branding fields", () => {
  const body = JSON.parse(
    serializeInvoiceInput({
      ...legacyInput,
      templateKey: "classic",
      fontKey: "studio",
      accentColor: "#F7F2E9",
      brandTagline: "Premium studio",
    }),
  );
  expect(body).not.toHaveProperty("templateKey");
  expect(body).not.toHaveProperty("fontKey");
  expect(body).not.toHaveProperty("accentColor");
  expect(body).not.toHaveProperty("brandTagline");
});

test("backend validation messages about unsupported fields are friendly", () => {
  const message = getInvoiceRequestErrorMessage(
    ["property templateKey should not exist", "property fontKey should not exist"],
    "Failed to create invoice",
    400,
  );
  expect(message).toBe(
    "Some invoice details aren't supported by the server. Please refresh and try again.",
  );
  expect(message).not.toContain("should not exist");
});
