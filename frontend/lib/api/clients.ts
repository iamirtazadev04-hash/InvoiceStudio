import { clearAuthSession, getAccessToken } from "../auth/auth-api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://backend-eight-rosy-54.vercel.app/api/v1"
).replace(/\/+$/, "");

export interface BackendClient {
  id: string;
  organizationId: string;
  name: string;
  company?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  currency?: string | null;
  taxId?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateClientInput {
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  address?: string;
  currency?: string;
  taxId?: string;
  notes?: string;
}

export type UpdateClientInput = Partial<CreateClientInput>;

export type ClientStatus = "ACTIVE" | "OVERDUE" | "NO_INVOICES";
export type ClientStatusFilter = ClientStatus | "ALL";

export interface ClientSummary extends BackendClient {
  invoiceCount: number;
  totalBilled: number;
  outstanding: number;
  lastInvoiceAt: string | null;
  status: ClientStatus;
}

export interface ClientDirectorySummary {
  totalClients: number;
  totalBilled: number;
  outstanding: number;
  overdueClients: number;
  currency: string;
}

export interface ClientDirectory {
  items: ClientSummary[];
  summary: ClientDirectorySummary;
  total: number;
  page: number;
  pageSize: number;
}

export interface ClientDirectoryQuery {
  search?: string;
  status?: ClientStatusFilter;
  page?: number;
  pageSize?: number;
}

function dispatchClientChanged() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("client-data-changed"));
  }
}

function errorMessage(payload: unknown, fallback: string): string {
  if (payload && typeof payload === "object" && "message" in payload) {
    const message = (payload as { message?: unknown }).message;
    if (typeof message === "string" && message.trim()) return message;
  }
  return fallback;
}

async function parsePayload(response: Response, fallback: string): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error(`The client service returned an unreadable response (${fallback}).`);
  }
}

function handleAuthFailure(status: number) {
  if (status === 401) clearAuthSession();
}

function isClientDirectory(value: unknown): value is ClientDirectory {
  if (!value || typeof value !== "object") return false;
  const payload = value as Partial<ClientDirectory>;
  return (
    Array.isArray(payload.items) &&
    !!payload.summary &&
    typeof payload.summary.totalClients === "number" &&
    typeof payload.total === "number" &&
    typeof payload.page === "number" &&
    typeof payload.pageSize === "number"
  );
}

export async function fetchClientDirectory(
  query: ClientDirectoryQuery = {},
  signal?: AbortSignal,
): Promise<ClientDirectory> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status && query.status !== "ALL") params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  const queryString = params.toString();

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/clients${queryString ? `?${queryString}` : ""}`,
      {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
        signal,
      },
    );
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("Could not reach your client workspace. Check your connection and retry.");
  }

  const payload = await parsePayload(response, "clients request");
  if (!response.ok) {
    handleAuthFailure(response.status);
    throw new Error(errorMessage(payload, `Could not load clients (${response.status}).`));
  }
  if (!isClientDirectory(payload)) {
    throw new Error("The client service returned an unexpected response.");
  }
  return payload;
}

export async function listClients(
  search?: string,
  signal?: AbortSignal,
): Promise<BackendClient[]> {
  const directory = await fetchClientDirectory(
    { search, page: 1, pageSize: 100 },
    signal,
  );
  return directory.items.map((item) => ({
    id: item.id,
    organizationId: item.organizationId,
    name: item.name,
    company: item.company,
    email: item.email,
    phone: item.phone,
    address: item.address,
    currency: item.currency,
    taxId: item.taxId,
    notes: item.notes,
    createdAt: item.createdAt,
    updatedAt: item.updatedAt,
  }));
}

export async function createClient(dto: CreateClientInput): Promise<BackendClient> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/clients`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: JSON.stringify(dto),
    });
  } catch {
    throw new Error("Could not save the client. Check your connection and retry.");
  }

  const payload = await parsePayload(response, "create request");
  if (!response.ok) {
    handleAuthFailure(response.status);
    throw new Error(errorMessage(payload, `Failed to create client (${response.status}).`));
  }
  dispatchClientChanged();
  return payload as BackendClient;
}

export async function updateClient(
  id: string,
  dto: UpdateClientInput,
): Promise<BackendClient> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/clients/${id}`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: JSON.stringify(dto),
    });
  } catch {
    throw new Error("Could not update the client. Check your connection and retry.");
  }

  const payload = await parsePayload(response, "update request");
  if (!response.ok) {
    handleAuthFailure(response.status);
    throw new Error(errorMessage(payload, `Failed to update client (${response.status}).`));
  }
  dispatchClientChanged();
  return payload as BackendClient;
}

export async function deleteClient(id: string): Promise<void> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/clients/${id}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    });
  } catch {
    throw new Error("Could not delete the client. Check your connection and retry.");
  }

  if (!response.ok) {
    const payload = await parsePayload(response, "delete request");
    handleAuthFailure(response.status);
    throw new Error(errorMessage(payload, `Failed to delete client (${response.status}).`));
  }
  dispatchClientChanged();
}
