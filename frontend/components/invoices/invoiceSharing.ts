import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import type { Invoice } from "../../lib/invoice/types";

export interface InvoiceShareContent {
  subject: string;
  message: string;
}

export type WebShareApi = Pick<Navigator, "share"> &
  Partial<Pick<Navigator, "canShare">>;

export type WebShareResult =
  | "unsupported"
  | "shared-file"
  | "shared-details"
  | "canceled";

function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function shareDate(value: string): string {
  if (!value) return "Not set";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const parsed = new Date(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(parsed.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

export function createInvoiceShareContent(
  invoice: Invoice,
  calculation: InvoiceCalculationResult,
): InvoiceShareContent {
  const invoiceNumber = invoice.invoiceNumber.trim() || "Draft invoice";
  const clientName = invoice.client.name.trim() || "Client";
  const senderName = invoice.sender.name.trim() || "Your business";
  const itemDetails = invoice.items.map((item, index) => {
    const calculatedItem = calculation.items[index];
    const quantity = calculatedItem?.quantity ?? 0;
    const unitPrice = calculatedItem?.unitPrice ?? 0;
    const lineTotal = calculatedItem?.totalAmount ?? 0;
    const description = item.description.trim() || `Item ${index + 1}`;
    return `• ${description} — Qty ${quantity} × ${formatMoney(unitPrice, invoice.currency)}; line total ${formatMoney(lineTotal, invoice.currency)}`;
  });

  const lines = [
    `Invoice ${invoiceNumber}`,
    `To: ${clientName}`,
    `From: ${senderName}`,
    `Issue date: ${shareDate(invoice.issuedAt)}`,
    `Due date: ${shareDate(invoice.dueAt)}`,
    "",
    "Items:",
    ...(itemDetails.length ? itemDetails : ["• No items added"]),
    "",
    `Subtotal: ${formatMoney(calculation.subtotal, invoice.currency)}`,
  ];

  if (calculation.discountAmount > 0) {
    lines.push(`Discount: -${formatMoney(calculation.discountAmount, invoice.currency)}`);
  }
  lines.push(
    `Tax: ${formatMoney(calculation.taxAmount, invoice.currency)}`,
    `Shipping: ${formatMoney(calculation.shippingAmount, invoice.currency)}`,
    `Total: ${formatMoney(calculation.totalAmount, invoice.currency)}`,
    `Paid: ${formatMoney(calculation.paidAmount, invoice.currency)}`,
    `Balance due: ${formatMoney(calculation.remainingBalance, invoice.currency)}`,
  );

  if (invoice.notes?.trim()) lines.push("", `Note: ${invoice.notes.trim()}`);

  return {
    subject: `Invoice ${invoiceNumber} from ${senderName}`,
    message: `Hello ${clientName},\n\nHere are the details for invoice ${invoiceNumber}.\n\n${lines.join("\n")}`,
  };
}

export function createWhatsAppShareUrl(
  invoice: Invoice,
  calculation: InvoiceCalculationResult,
): string {
  const { message } = createInvoiceShareContent(invoice, calculation);
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function createEmailShareUrl(
  invoice: Invoice,
  calculation: InvoiceCalculationResult,
): string {
  const { subject, message } = createInvoiceShareContent(invoice, calculation);
  const recipient = invoice.client.email?.trim() ?? "";
  return `mailto:${encodeURIComponent(recipient)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
}

export async function shareInvoiceWithWebApi(
  shareApi: WebShareApi | undefined,
  title: string,
  text: string,
  createPdfFile: () => Promise<File>,
  onPdfReady?: () => void,
): Promise<WebShareResult> {
  if (!shareApi || typeof shareApi.share !== "function") return "unsupported";

  try {
    const file = await createPdfFile();
    onPdfReady?.();
    let canShareFile = false;
    try {
      canShareFile = shareApi.canShare?.({ files: [file] }) ?? false;
    } catch {
      canShareFile = false;
    }

    if (canShareFile) {
      await shareApi.share({ title, text, files: [file] });
      return "shared-file";
    }

    await shareApi.share({ title, text });
    return "shared-details";
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") return "canceled";
    throw error;
  }
}
