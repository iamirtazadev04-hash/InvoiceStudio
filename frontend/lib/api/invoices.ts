import type { InvoiceAppearance } from "../invoice/appearance";
import type { InvoiceStatus } from "../dashboard/types";
import type { InvoiceBrandingFields } from "../invoice/types";
import { clearAuthSession, getValidAccessToken } from "../auth/auth-api";
import { getTemplateSchema, hasTemplateField } from "../invoice/templateSchemas";

const API_BASE_URL = "/api/v1";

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
  createdAt?: string;
  paidAt?: string | null;
  clientId?: string | null;
  clientCompany?: string | null;
  clientPhone?: string | null;
  clientAddress?: string | null;
  senderName?: string | null;
  senderEmail?: string | null;
  senderPhone?: string | null;
  senderAddress?: string | null;
  senderLogoUrl?: string | null;
};

export type InvoiceDetail = InvoiceSummary & {
  items: Array<{
    id?: string;
    description: string;
    quantity: string | number;
    unitPrice: string | number;
    discountType?: "NONE" | "PERCENTAGE" | "FIXED";
    discountValue?: string | number;
    taxRate?: string | number;
  }>;
  globalDiscountType?: "NONE" | "PERCENTAGE" | "FIXED";
  globalDiscountValue?: string | number;
  taxRate?: string | number;
  shippingAmount?: string | number;
  depositPaid?: string | number;
  notes?: string | null;
  paymentTerms?: string | null;
  bankDetails?: Record<string, string> | null;
};

export type InvoiceItemInput = {
  description: string;
  quantity: number;
  unitPrice: number;
  discountType?: "NONE" | "PERCENTAGE" | "FIXED";
  discountValue?: number;
  taxRate?: number;
};

export type CreateInvoiceInput = InvoiceBrandingFields & {
  clientId?: string;
  invoiceNumber?: string;
  clientName?: string;
  clientCompany?: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  senderName?: string;
  senderEmail?: string;
  senderPhone?: string;
  senderAddress?: string;
  senderLogoUrl?: string | null;
  currency: string;
  issueDate?: string;
  issuedAt?: string;
  dueDate?: string;
  dueAt?: string;
  notes?: string;
  paymentTerms?: string;
  paymentMethod?: string;
  taxRate?: number;
  globalDiscountType?: "NONE" | "PERCENTAGE" | "FIXED";
  globalDiscountValue?: number;
  shippingAmount?: number;
  depositPaid?: number;
  bankDetails?: Record<string, string>;
  items: InvoiceItemInput[];
};

export type UpdateInvoiceInput = Partial<CreateInvoiceInput>;

export class InvoiceApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: Record<string, string> = {},
  ) {
    super(message);
    this.name = "InvoiceApiError";
  }
}

function toInvoiceApiPayload(dto: CreateInvoiceInput | UpdateInvoiceInput): Record<string, unknown> {
  const payload: Record<string, unknown> = { ...dto };
  if (typeof payload.templateKey === "string") {
    const schema = getTemplateSchema(payload.templateKey);
    for (const fieldName of [
      "brandTagline",
      "globalDiscountType",
      "globalDiscountValue",
      "taxRate",
      "shippingAmount",
      "depositPaid",
      "bankDetails",
      "paymentTerms",
      "paymentMethod",
      "notes",
    ]) {
      if (!hasTemplateField(schema, fieldName)) delete payload[fieldName];
    }
  }
  if (typeof payload.brandTagline === "string") {
    const trimmed = payload.brandTagline.trim();
    if (trimmed) {
      payload.brandTagline = trimmed;
    } else {
      delete payload.brandTagline;
    }
  }
  // The server accepts paymentTerms only as one of its fixed options and
  // paymentMethod as its own field; empty values are left out.
  if (!payload.paymentTerms) delete payload.paymentTerms;
  if (!payload.paymentMethod) delete payload.paymentMethod;
  return payload;
}

export function serializeInvoiceInput(dto: CreateInvoiceInput | UpdateInvoiceInput): string {
  return JSON.stringify(toInvoiceApiPayload(dto));
}

export function getInvoiceRequestErrorMessage(
  errorMessage: unknown,
  action: string,
  status: number,
): string {
  const parts = Array.isArray(errorMessage)
    ? errorMessage.filter((part): part is string => typeof part === "string")
    : typeof errorMessage === "string"
      ? [errorMessage]
      : [];
  if (parts.some((part) => /property\s+\w+\s+should not exist/i.test(part))) {
    return "Some invoice details aren't supported by the server. Please refresh and try again.";
  }
  if (typeof errorMessage === "string") return errorMessage;
  if (parts.length > 0) return parts.join(", ");
  return `${action} (${status}).`;
}

async function readInvoiceResponse(response: Response, action: string): Promise<unknown> {
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) clearAuthSession();
    const errorMessage = isRecord(payload) ? payload.message : payload;
    const fieldErrors =
      isRecord(payload) && isRecord(payload.fieldErrors)
        ? Object.fromEntries(
            Object.entries(payload.fieldErrors).filter(
              (entry): entry is [string, string] => typeof entry[1] === "string",
            ),
          )
        : {};
    // Name the actual problem instead of the server's general summary.
    const firstFieldError = Object.values(fieldErrors)[0];
    throw new InvoiceApiError(
      firstFieldError ?? getInvoiceRequestErrorMessage(errorMessage, action, response.status),
      response.status,
      fieldErrors,
    );
  }
  return payload;
}

export async function getInvoice(id: string): Promise<InvoiceDetail> {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/invoices/${encodeURIComponent(id)}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      cache: "no-store",
    });
  } catch {
    throw new Error("Could not connect to the server to load this invoice.");
  }
  const payload = await readInvoiceResponse(response, "Could not load invoice");
  if (!isRecord(payload) || typeof payload.id !== "string" || !Array.isArray(payload.items)) {
    throw new Error("The invoice service returned an unexpected invoice.");
  }
  return payload as unknown as InvoiceDetail;
}

export async function updateInvoice(id: string, dto: UpdateInvoiceInput): Promise<InvoiceDetail> {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/invoices/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: serializeInvoiceInput(dto),
    });
  } catch {
    throw new Error("Could not connect to the server to update this invoice.");
  }
  const payload = await readInvoiceResponse(response, "Could not update invoice");
  if (!isRecord(payload) || typeof payload.id !== "string" || !Array.isArray(payload.items)) {
    throw new Error("The invoice service returned an unexpected invoice.");
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("invoice-data-changed"));
  return payload as unknown as InvoiceDetail;
}

export async function updateInvoiceStatus(id: string, status: InvoiceStatus): Promise<InvoiceSummary> {
  const token = await getValidAccessToken();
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
    const responseMessage = payload && typeof payload === "object" && "message" in payload
      ? payload.message
      : undefined;
    const message = typeof responseMessage === "string"
      ? responseMessage
      : Array.isArray(responseMessage) && responseMessage.every((item) => typeof item === "string")
        ? responseMessage.join(" ")
        : `Failed to update invoice status (${response.status}).`;
    throw new Error(message);
  }
  if (typeof window !== "undefined") window.dispatchEvent(new Event("invoice-data-changed"));
  return payload as InvoiceSummary;
}

export type ForwardInvoiceInput = {
  to?: string;
  cc?: string[];
  bcc?: string[];
  subject?: string;
  message?: string;
};

export type ForwardInvoiceResult = {
  invoice: InvoiceSummary;
  sentTo: string;
  publicUrl: string;
};

export type PublicInvoiceLinkResult = {
  token: string;
  publicUrl: string;
};

export type PublicInvoiceDetail = {
  id: string;
  invoiceNumber: string;
  status: InvoiceStatus;
  currency: string;
  issuedAt: string;
  dueAt: string;
  subtotal: string | number;
  globalDiscount: string | number;
  taxAmount: string | number;
  shippingAmount: string | number;
  totalAmount: string | number;
  depositPaid: string | number;
  balanceDue: string | number;
  notes?: string | null;
  paymentTerms?: string | null;
  bankDetails?: Record<string, string> | null;
  templateKey?: string | null;
  fontKey?: string | null;
  accentColor?: string | null;
  brandTagline?: string | null;
  appearance?: InvoiceAppearance | null;
  clientName: string;
  clientCompany?: string | null;
  senderName?: string | null;
  senderEmail?: string | null;
  senderPhone?: string | null;
  senderAddress?: string | null;
  senderLogoUrl?: string | null;
  organization: { name: string };
  viewedAt?: string | null;
  paidAt?: string | null;
  cancelledAt?: string | null;
  items: Array<{
    description: string;
    quantity: string | number;
    unitPrice: string | number;
    discountType?: "NONE" | "PERCENTAGE" | "FIXED";
    discountValue?: string | number;
    taxRate?: string | number;
    lineTotal: string | number;
  }>;
};

export async function getPublicInvoice(token: string): Promise<PublicInvoiceDetail> {
  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/public/invoices/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
  } catch {
    throw new Error("Could not connect to the server to load this invoice.");
  }
  const payload = await readInvoiceResponse(response, "Could not load invoice");
  if (!isRecord(payload) || typeof payload.id !== "string" || !Array.isArray(payload.items)) {
    throw new Error("The invoice service returned an unexpected invoice.");
  }
  return payload as unknown as PublicInvoiceDetail;
}

/** Starts a Safepay checkout for a public invoice link and returns the hosted checkout URL. */
export async function createPublicPayment(token: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/public/invoices/${encodeURIComponent(token)}/pay`, {
      method: "POST",
      cache: "no-store",
    });
  } catch {
    throw new Error("Could not connect to the payment service.");
  }
  const payload = await readInvoiceResponse(response, "Payment could not be started");
  if (!isRecord(payload) || typeof payload.checkoutUrl !== "string" || !payload.checkoutUrl.startsWith("https://")) {
    throw new Error("The payment service returned an unexpected response.");
  }
  return payload.checkoutUrl;
}

export async function getPublicLink(id: string): Promise<PublicInvoiceLinkResult> {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/invoices/${encodeURIComponent(id)}/public-link`,
      {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
        cache: "no-store",
      },
    );
  } catch {
    throw new Error("Could not connect to the server to generate a public link.");
  }

  const payload = await readInvoiceResponse(response, "Could not generate public invoice link");
  if (!isRecord(payload) || typeof payload.publicUrl !== "string") {
    throw new Error("The invoice service returned an unexpected public link response.");
  }
  return {
    token: typeof payload.token === "string" ? payload.token : "",
    publicUrl: payload.publicUrl,
  };
}

export async function forwardInvoice(
  id: string,
  input: ForwardInvoiceInput = {},
): Promise<ForwardInvoiceResult> {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/invoices/${encodeURIComponent(id)}/forward`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify(input),
      },
    );
  } catch {
    throw new Error("Could not connect to the server to send this invoice.");
  }

  const payload = await readInvoiceResponse(response, "Failed to send invoice");
  if (
    !isRecord(payload) ||
    !isInvoiceSummary(payload.invoice) ||
    typeof payload.sentTo !== "string" ||
    typeof payload.publicUrl !== "string"
  ) {
    throw new Error("The invoice service returned an unexpected send response.");
  }

  if (typeof window !== "undefined") window.dispatchEvent(new Event("invoice-data-changed"));
  return {
    invoice: payload.invoice,
    sentTo: payload.sentTo,
    publicUrl: payload.publicUrl,
  };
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
    (value.createdAt === undefined || typeof value.createdAt === "string") &&
    (value.paidAt === undefined ||
      value.paidAt === null ||
      typeof value.paidAt === "string") &&
    isOptionalString(value.templateKey) &&
    isOptionalString(value.fontKey) &&
    isOptionalString(value.accentColor) &&
    isOptionalString(value.senderName) &&
    isOptionalString(value.senderEmail) &&
    isOptionalString(value.senderPhone) &&
    isOptionalString(value.senderAddress) &&
    isOptionalString(value.senderLogoUrl)
  );
}

export function serializeCreateInvoiceInput(dto: CreateInvoiceInput): string {
  return serializeInvoiceInput(dto);
}

export async function listInvoices(signal?: AbortSignal): Promise<InvoiceSummary[]> {
  const token = await getValidAccessToken();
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
  const token = await getValidAccessToken();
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

  const payload = await readInvoiceResponse(response, "Failed to create invoice");
  if (!isInvoiceSummary(payload)) throw new Error("The invoice service returned an unexpected invoice.");

  if (typeof window !== "undefined") window.dispatchEvent(new Event("invoice-data-changed"));
  return payload;
}

export async function getNextInvoiceNumber(): Promise<string> {
  let token: string | null = null;
  try {
    token = await getValidAccessToken();
  } catch {
    // Keep local invoice creation available when the account service is offline.
  }
  if (token) {
    try {
      const response = await fetch(`${API_BASE_URL}/invoices/next-number`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
        cache: "no-store",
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
    const year = String(new Date().getUTCFullYear()).slice(-2);
    for (const item of list) {
      const m = String(item.invoiceNumber || "").match(new RegExp(`-${year}-(\\d+)$`, "i"));
      if (m && m[1]) {
        const num = parseInt(m[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
    return `INV-${year}-${String(maxNum + 1).padStart(2, "0")}`;
  } catch {
    return "";
  }
}
