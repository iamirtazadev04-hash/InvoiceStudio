import type { PublicInvoiceDetail } from "../api/invoices";

/** Server-side fetch used only for link-preview metadata (WhatsApp, SMS, email). */
export async function fetchInvoiceForPreview(token: string): Promise<PublicInvoiceDetail | null> {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
  if (!base?.startsWith("http")) return null;
  try {
    const response = await fetch(`${base}/public/invoices/${encodeURIComponent(token)}`, {
      cache: "no-store",
    });
    if (!response.ok) return null;
    const payload = (await response.json()) as PublicInvoiceDetail;
    return payload && Array.isArray(payload.items) ? payload : null;
  } catch {
    return null;
  }
}

export function previewBusinessName(invoice: PublicInvoiceDetail): string {
  return invoice.senderName?.trim() || invoice.organization?.name?.trim() || "Invoice XD";
}

export function previewAmount(invoice: PublicInvoiceDetail): string {
  const value = Number(invoice.balanceDue ?? invoice.totalAmount);
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency }).format(value);
  } catch {
    return `${invoice.currency} ${value.toFixed(2)}`;
  }
}

export function previewDueDate(invoice: PublicInvoiceDetail): string {
  const date = new Date(invoice.dueAt);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
