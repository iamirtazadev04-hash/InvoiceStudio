import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";

export interface InvoicePreviewModel {
  invoiceNumber: string;
  issuedAt: string;
  dueAt: string;
  currency: string;
  sender: Invoice["sender"];
  client: Invoice["client"];
  items: Array<{
    id: string;
    description: string;
    quantity: Invoice["items"][number]["quantity"];
    unitPrice: Invoice["items"][number]["unitPrice"];
    amount: number;
  }>;
  subtotal: number;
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
}

/** Combine current builder fields with its already-calculated totals for display. */
export function createInvoicePreviewModel(
  invoice: Invoice,
  calculation: InvoiceCalculationResult,
): InvoicePreviewModel {
  return {
    invoiceNumber: invoice.invoiceNumber,
    issuedAt: invoice.issuedAt,
    dueAt: invoice.dueAt,
    currency: invoice.currency,
    sender: invoice.sender,
    client: invoice.client,
    items: invoice.items.map((item, index) => ({
      id: item.id,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      amount: calculation.items[index]?.totalAmount ?? 0,
    })),
    subtotal: calculation.subtotal,
    discountAmount: calculation.discountAmount,
    taxAmount: calculation.taxAmount,
    shippingAmount: calculation.shippingAmount,
    totalAmount: calculation.totalAmount,
    paidAmount: calculation.paidAmount,
    remainingBalance: calculation.remainingBalance,
    discountType: invoice.discountType,
    discountValue: invoice.discountValue,
    notes: invoice.notes ?? "",
    paymentTerms: invoice.paymentTerms ?? "",
  };
}
