import type { PublicInvoiceDetail } from "../api/invoices";

/** Server-side fetch used only for link-preview metadata (WhatsApp, SMS, email). */
export async function fetchInvoiceForPreview(token: string): Promise<PublicInvoiceDetail | null> {
  const configured = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
  const base = configured?.startsWith("http") ? configured : "https://api.invoicexd.com/api/v1";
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

/** Colour of the link card. Light colours would hide the white amount, so they fall back to a deep blue. */
export function previewAccent(color?: string | null): string {
  if (!color || !/^#[0-9a-f]{6}$/i.test(color)) return "#1d4ed8";
  const [r, g, b] = [1, 3, 5].map((index) => parseInt(color.slice(index, index + 2), 16));
  return (r * 299 + g * 587 + b * 114) / 1000 > 170 ? "#1d4ed8" : color;
}
