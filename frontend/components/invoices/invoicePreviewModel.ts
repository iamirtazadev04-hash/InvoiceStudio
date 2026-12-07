import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";

type PreviewSourceItem = Invoice["items"][number] & {
  subDescription?: string | null;
};

export interface InvoicePreviewModel {
  invoiceNumber: string;
  poNumber: string;
  issuedAt: string;
  dueAt: string;
  currency: string;
  sender: Invoice["sender"];
  client: Invoice["client"];
  items: Array<{
    id: string;
    description: string;
    subDescription: string;
    quantity: Invoice["items"][number]["quantity"];
    unitPrice: Invoice["items"][number]["unitPrice"];
    amount: number;
  }>;
  subtotal: number;
  taxRate: number;
  discountAmount: number;
  taxAmount: number;
  shippingAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  discountType: Invoice["discountType"];
  discountValue: Invoice["discountValue"];
  notes: string;
  paymentTerms: string;
  paymentMethod: string;
}

/** Combine current builder fields with its already-calculated totals for display. */
export function createInvoicePreviewModel(
  invoice: Invoice,
  calculation: InvoiceCalculationResult,
): InvoicePreviewModel {
  return {
    invoiceNumber: invoice.invoiceNumber,
    poNumber: invoice.poNumber ?? "",
    issuedAt: invoice.issuedAt,
    dueAt: invoice.dueAt,
    currency: invoice.currency,
    sender: invoice.sender,
    client: invoice.client,
    items: invoice.items.map((item, index) => {
      const source = item as PreviewSourceItem;
      const calculated = calculation.items[index];
      const lineAmount = calculated
        ? calculated.taxableAmount + calculated.discountAmount
        : 0;
      return {
        id: source.id,
        description: source.description,
        subDescription:
          typeof source.subDescription === "string"
            ? source.subDescription.trim()
            : "",
        quantity: source.quantity,
        unitPrice: source.unitPrice,
        amount: lineAmount,
      };
    }),
    subtotal: calculation.subtotal,
    taxRate: Number(invoice.taxRate ?? 0),
    discountAmount: calculation.discountAmount,
    taxAmount: calculation.taxAmount,
    shippingAmount: calculation.shippingAmount,
    totalAmount: calculation.totalAmount,
    paidAmount: calculation.paidAmount,
    remainingBalance: calculation.remainingBalance,
    discountType: invoice.discountType,
    discountValue: invoice.discountValue,
    notes: (invoice.notes ?? "").trim(),
    paymentTerms: (invoice.paymentTerms ?? "").trim(),
    paymentMethod: (invoice.paymentMethod ?? "").trim(),
  };
}
