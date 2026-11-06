/** Values accepted from editable invoice fields before validation. */
export type NumericInput = number | string | null | undefined;

/** Matches the backend Prisma DiscountType enum. */
export type DiscountType = "NONE" | "PERCENTAGE" | "FIXED";

/** ISO 4217 currency code, represented as three uppercase letters (for example, USD). */
export type CurrencyCode = string;

/** Tax rates are fractions in the inclusive range 0–1, matching the API contract. */
export type TaxRate = NumericInput;

export interface ClientDetails {
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  address?: string;
}

export interface SenderDetails {
  name: string;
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
}
