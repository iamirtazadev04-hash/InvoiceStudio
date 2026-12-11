import type { InvoiceAppearance } from "./appearance";

import type { InvoiceThemeSelection } from "./theme";

/** Values accepted from editable invoice fields before validation. */
export type NumericInput = number | string | null | undefined;

/** Matches the backend Prisma DiscountType enum. */
export type DiscountType = "NONE" | "PERCENTAGE" | "FIXED";

/** ISO 4217 currency code, represented as three uppercase letters (for example, USD). */
export type CurrencyCode = string;

/** Tax rates are fractions in the inclusive range 0–1, matching the API contract. */
export type TaxRate = NumericInput;

/** Branding keys transported by the invoice API. */
export type InvoiceTemplateKey = string;
export type InvoiceFontKey = string;

/**
 * API-facing invoice branding. These optional fields stay separate from the
 * resolved `Invoice.theme` so legacy invoices without branding still load.
 */
export interface InvoiceBrandingFields {
  templateKey?: InvoiceTemplateKey | null;
  fontKey?: InvoiceFontKey | null;
  accentColor?: string | null;
  brandTagline?: string | null;
  appearance?: InvoiceAppearance | null;
}

export interface ClientDetails {
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  address?: string;
}

export interface SenderDetails {
  name: string;
  logoUrl?: string;
  tagline?: string;
  company?: string;
  email?: string;
  phone?: string;
  address?: string;
  taxId?: string;
}

export interface InvoiceItem {
  id: string;
  description: string;
  quantity: NumericInput;
  unitPrice: NumericInput;
  discountType?: DiscountType;
  discountValue?: NumericInput;
  /** Optional per-item fractional tax rate; falls back to the invoice rate. */
  taxRate?: TaxRate;
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  poNumber?: string;
  currency: CurrencyCode;
  issuedAt: string;
  dueAt: string;
  sender: SenderDetails;
  client: ClientDetails;
  items: InvoiceItem[];
  taxRate?: TaxRate;
  discountType?: DiscountType;
  discountValue?: NumericInput;
  shippingAmount?: NumericInput;
  /** Amount already paid, equivalent to backend `depositPaid`. */
  paidAmount?: NumericInput;
  notes?: string;
  paymentTerms?: string;
  paymentMethod?: string;
  /** Frozen invoice branding; absent values resolve to the legacy studio theme. */
  theme?: InvoiceThemeSelection;
  appearance?: InvoiceAppearance;
}
