import type { InvoiceStatus } from "../dashboard/types";
import type { InvoiceBrandingFields } from "../invoice/types";
import { clearAuthSession, getAccessToken } from "../auth/auth-api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://backend-eight-rosy-54.vercel.app/api/v1"
).replace(/\/+$/, "");

export type InvoiceSummary = InvoiceBrandingFields & {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: string;
  clientName: string;
  clientEmail?: string | null;
  totalAmount: string | number;
  balanceDue: string | number;
  issuedAt: string;
  dueAt: string;
  paidAt?: string | null;
};

export type InvoiceItemInput = {
  description: string;
  quantity: number;
  unitPrice: number;
  discountType?: "PERCENTAGE" | "FIXED";
  discountValue?: number;
  taxRate?: number;
};

export type CreateInvoiceInput = InvoiceBrandingFields & {
  clientId?: string;
  invoiceNumber?: string;
  clientName?: string;
  clientCompany?: string;
  clientEmail?: string;
  clientAddress?: string;
  currency: string;
  issueDate?: string;
  issuedAt?: string;
  dueDate?: string;
  dueAt?: string;
  notes?: string;
  paymentTerms?: string;
  taxRate?: number;
  items: InvoiceItemInput[];
};

export type UpdateInvoiceInput = Partial<CreateInvoiceInput>;

export async function updateInvoiceStatus(id: string, status: InvoiceStatus): Promise<InvoiceSummary> {
  const token = getAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/invoices/${id}/status`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: JSON.stringify({ status }),
    });
  } catch {
    throw new Error("Could not connect to the server to update invoice status.");
  }
  const payload = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) clearAuthSession();
    const message =
      payload && typeof payload.message === "string"
        ? payload.message
        : `Failed to update invoice status (${response.status}).`;
    throw new Error(message);
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("invoice-data-changed"));
  return payload as InvoiceSummary;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isOptionalString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === "string";
}

export function isInvoiceSummary(value: unknown): value is InvoiceSummary {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.invoiceNumber === "string" &&
    typeof value.status === "string" &&
    ["DRAFT", "SENT", "VIEWED", "PAID", "OVERDUE", "CANCELLED"].includes(
      value.status,
    ) &&
    typeof value.currency === "string" &&
    typeof value.clientName === "string" &&
    (value.clientEmail === undefined ||
      value.clientEmail === null ||
      typeof value.clientEmail === "string") &&
    (typeof value.totalAmount === "string" ||
      typeof value.totalAmount === "number") &&
    (typeof value.balanceDue === "string" ||
      typeof value.balanceDue === "number") &&
    typeof value.issuedAt === "string" &&
    typeof value.dueAt === "string" &&
    (value.paidAt === undefined ||
      value.paidAt === null ||
      typeof value.paidAt === "string") &&
    isOptionalString(value.templateKey) &&
    isOptionalString(value.fontKey) &&
    isOptionalString(value.accentColor)
  );
}

export function serializeCreateInvoiceInput(dto: CreateInvoiceInput): string {
  return JSON.stringify(dto);
}

export async function listInvoices(signal?: AbortSignal): Promise<InvoiceSummary[]> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/invoices`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new Error(
      "Could not reach your invoice workspace. Check your connection and try again.",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The invoice service returned an unreadable response.");
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearAuthSession();
    }
    const message =
      isRecord(payload) && typeof payload.message === "string"
        ? payload.message
        : `Could not load invoices (${response.status}).`;
    throw new Error(message);
  }
  if (!Array.isArray(payload) || !payload.every(isInvoiceSummary)) {
    throw new Error("The invoice service returned an unexpected response.");
  }

  return payload;
}

export async function createInvoice(dto: CreateInvoiceInput): Promise<InvoiceSummary> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/invoices`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: serializeCreateInvoiceInput(dto),
    });
  } catch {
    throw new Error("Could not connect to the server to create invoice.");
  }

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      clearAuthSession();
    }
    const message =
      payload && typeof payload.message === "string"
        ? payload.message
        : Array.isArray(payload?.message)
          ? payload.message.join(", ")
          : `Failed to create invoice (${response.status})`;
    throw new Error(message);
  }

  if (typeof window !== "undefined") window.dispatchEvent(new Event("invoice-data-changed"));
  return payload as InvoiceSummary;
}

export async function getNextInvoiceNumber(): Promise<string> {
  const token = getAccessToken();
  if (token) {
    try {
      const response = await fetch(`${API_BASE_URL}/invoices/next-number`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      if (response.ok) {
        const data = await response.json();
        if (data && typeof data.nextInvoiceNumber === "string") {
          return data.nextInvoiceNumber;
        }
      }
    } catch {}
  }

  try {
    const raw = typeof window !== "undefined" ? localStorage.getItem("invoicestudio_local_invoices") : null;
    const list = raw ? JSON.parse(raw) : [];
    let maxNum = 0;
    for (const item of list) {
      const m = String(item.invoiceNumber || "").match(/^INV-(\d+)$/i);
      if (m && m[1]) {
        const num = parseInt(m[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
    return `INV-${String(maxNum + 1).padStart(4, "0")}`;
  } catch {
    return "";
  }
}
