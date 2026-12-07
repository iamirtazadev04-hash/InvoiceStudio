import type { Invoice } from "./types";

export const GUEST_INVOICE_DRAFT_KEY = "invoice-studio:guest-invoice-draft";

export type GuestInvoiceDraft = {
  invoice: Invoice;
  bankDetails: Record<string, string>;
  acceptedPaymentMethods: string[];
  action: "save" | "send";
  createdInvoiceId?: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNumericInput(value: unknown): boolean {
  return value === undefined || value === null ||
    (typeof value === "string" &&
      (!value.trim() || Number.isFinite(Number(value)))) ||
    (typeof value === "number" && Number.isFinite(value));
}

function hasOnlyOptionalStrings(
  value: Record<string, unknown>,
  keys: string[],
): boolean {
  return keys.every((key) =>
    value[key] === undefined || value[key] === null || typeof value[key] === "string",
  );
}

function isInvoice(value: unknown): value is Invoice {
  if (!isRecord(value) || typeof value.id !== "string" ||
      typeof value.invoiceNumber !== "string" || typeof value.currency !== "string" ||
      typeof value.issuedAt !== "string" || typeof value.dueAt !== "string" ||
      !isRecord(value.sender) || typeof value.sender.name !== "string" ||
      !hasOnlyOptionalStrings(value.sender, [
        "company", "email", "phone", "address", "logoUrl", "tagline", "taxId",
      ]) ||
      !isRecord(value.client) || typeof value.client.name !== "string" ||
      !hasOnlyOptionalStrings(value.client, ["company", "email", "phone", "address"]) ||
      !Array.isArray(value.items) || !isRecord(value.theme) ||
      !hasOnlyOptionalStrings(value.theme, ["template", "fontPreset", "accentColor"]) ||
      !hasOnlyOptionalStrings(value, ["poNumber", "notes", "paymentTerms", "paymentMethod"]) ||
      !isNumericInput(value.taxRate) ||
      !isNumericInput(value.discountValue) ||
      !isNumericInput(value.shippingAmount) ||
      !isNumericInput(value.paidAmount) ||
      (value.discountType !== undefined &&
        !["NONE", "PERCENTAGE", "FIXED"].includes(String(value.discountType)))) return false;

  return value.items.every((item) =>
    isRecord(item) &&
    typeof item.id === "string" &&
    typeof item.description === "string" &&
    isNumericInput(item.quantity) &&
    isNumericInput(item.unitPrice) &&
    isNumericInput(item.discountValue) &&
    isNumericInput(item.taxRate) &&
    (item.discountType === undefined ||
      ["NONE", "PERCENTAGE", "FIXED"].includes(String(item.discountType))),
  );
}

function isGuestInvoiceDraft(value: unknown): value is GuestInvoiceDraft {
  return isRecord(value) &&
    isInvoice(value.invoice) &&
    isRecord(value.bankDetails) &&
    Object.values(value.bankDetails).every((item) => typeof item === "string") &&
    Array.isArray(value.acceptedPaymentMethods) &&
    value.acceptedPaymentMethods.every((item) => typeof item === "string") &&
    (value.action === "save" || value.action === "send") &&
    (value.createdInvoiceId === undefined || typeof value.createdInvoiceId === "string");
}

export function saveGuestInvoiceDraft(draft: GuestInvoiceDraft): void {
  window.sessionStorage.setItem(GUEST_INVOICE_DRAFT_KEY, JSON.stringify(draft));
}

export function readGuestInvoiceDraft(): GuestInvoiceDraft | null {
  const raw = window.sessionStorage.getItem(GUEST_INVOICE_DRAFT_KEY);
  if (!raw) return null;

  const draft: unknown = JSON.parse(raw);
  if (!isGuestInvoiceDraft(draft)) {
    throw new Error("The saved invoice draft is incomplete. Please return to the invoice and try again.");
  }
  return draft;
}

export function clearGuestInvoiceDraft(): void {
  window.sessionStorage.removeItem(GUEST_INVOICE_DRAFT_KEY);
}
