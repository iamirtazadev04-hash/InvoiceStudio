import { clearAuthSession, restoreAuthSession } from "../auth/auth-api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://staging.invoicexd.com/api/v1"
).replace(/\/+$/, "");

export class ClientApiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ClientApiError";
  }
}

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
  isSnapshot?: boolean;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object";
}

function errorMessage(payload: unknown, fallback: string): string {
  if (isRecord(payload) && typeof payload.message === "string" && payload.message.trim()) {
    return payload.message;
  }
  return fallback;
}

async function readPayload(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function requireAccessToken(): Promise<string> {
  const session = await restoreAuthSession().catch(() => null);
  if (!session?.accessToken) {
    throw new ClientApiError("Your session has expired. Please sign in again.", 401);
  }
  return session.accessToken;
}

async function fetchWithAuth(
  path: string,
  init: RequestInit = {},
  signal?: AbortSignal,
): Promise<Response> {
  const request = async (token: string) => {
    const headers = new Headers(init.headers);
    headers.set("Authorization", `Bearer ${token}`);
    return fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
      credentials: "include",
      signal,
    });
  };

  let response: Response;
  try {
    response = await request(await requireAccessToken());
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (error instanceof ClientApiError) throw error;
    throw new ClientApiError("Could not reach your client workspace. Check your connection and retry.");
  }

  if (response.status !== 401) return response;

  clearAuthSession();
  const refreshed = await restoreAuthSession().catch(() => null);
  if (!refreshed?.accessToken || signal?.aborted) {
    throw new ClientApiError("Your session has expired. Please sign in again.", 401);
  }
  try {
    return await request(refreshed.accessToken);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new ClientApiError("Could not reach your client workspace. Check your connection and retry.");
  }
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

function asNullableString(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}

function asNumber(value: unknown, fallback = 0): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function roundMoney(value: number): number {
  return Number(value.toFixed(2));
}

function normalizeClientSummary(value: unknown): ClientSummary | null {
  if (!isRecord(value)) return null;
  const id = asString(value.id);
  const name = asString(value.name);
  if (!id || !name) return null;
  const statusValue = asString(value.status);
  const status: ClientStatus =
    statusValue === "ACTIVE" || statusValue === "OVERDUE" || statusValue === "NO_INVOICES"
      ? statusValue
      : "NO_INVOICES";
  const createdAt = asString(value.createdAt) || new Date().toISOString();
  return {
    id,
    organizationId: asString(value.organizationId),
    name,
    company: asNullableString(value.company),
    email: asNullableString(value.email),
    phone: asNullableString(value.phone),
    address: asNullableString(value.address),
    currency: asString(value.currency, "USD") || "USD",
    taxId: asNullableString(value.taxId),
    notes: asNullableString(value.notes),
    invoiceCount: asNumber(value.invoiceCount),
    totalBilled: asNumber(value.totalBilled),
    outstanding: asNumber(value.outstanding),
    lastInvoiceAt: asNullableString(value.lastInvoiceAt),
    status,
    createdAt,
    updatedAt: asString(value.updatedAt, createdAt),
    ...(typeof value.isSnapshot === "boolean" ? { isSnapshot: value.isSnapshot } : {}),
  };
}

function summaryFromClients(items: ClientSummary[]): ClientDirectorySummary {
  return {
    totalClients: items.length,
    totalBilled: roundMoney(items.reduce((total, item) => total + item.totalBilled, 0)),
    outstanding: roundMoney(items.reduce((total, item) => total + item.outstanding, 0)),
    overdueClients: items.filter((item) => item.status === "OVERDUE").length,
    currency: items.find((item) => item.currency)?.currency || "USD",
  };
}

function normalizeClientDirectory(value: unknown): ClientDirectory | null {
  const root = isRecord(value) && isRecord(value.data) ? value.data : value;
  const rawItems = Array.isArray(root)
    ? root
    : isRecord(root) && Array.isArray(root.items)
      ? root.items
      : isRecord(root) && Array.isArray(root.clients)
        ? root.clients
        : null;
  if (!rawItems) return null;

  const items = rawItems
    .map(normalizeClientSummary)
    .filter((item): item is ClientSummary => item !== null);
  const fallback = summaryFromClients(items);
  if (!isRecord(root)) {
    return { items, summary: fallback, total: items.length, page: 1, pageSize: Math.max(items.length, 1) };
  }

  const summary = isRecord(root.summary)
    ? {
        totalClients: asNumber(root.summary.totalClients, fallback.totalClients),
        totalBilled: asNumber(root.summary.totalBilled, fallback.totalBilled),
        outstanding: asNumber(root.summary.outstanding, fallback.outstanding),
        overdueClients: asNumber(root.summary.overdueClients, fallback.overdueClients),
        currency: asString(root.summary.currency, fallback.currency) || fallback.currency,
      }
    : fallback;

  return {
    items,
    summary,
    total: asNumber(root.total, items.length),
    page: asNumber(root.page, 1),
    pageSize: asNumber(root.pageSize, Math.max(items.length, 1)),
  };
}

export async function fetchClientDirectory(
  query: ClientDirectoryQuery = {},
  signal?: AbortSignal,
): Promise<ClientDirectory> {
  const params = new URLSearchParams();
  if (query.search?.trim()) params.set("search", query.search.trim());
  if (query.status && query.status !== "ALL") params.set("status", query.status);
  if (query.page) params.set("page", String(query.page));
  if (query.pageSize) params.set("pageSize", String(query.pageSize));
  const queryString = params.toString();

  const response = await fetchWithAuth(
    `/clients${queryString ? `?${queryString}` : ""}`,
    {},
    signal,
  );
  const payload = await readPayload(response);
  if (!response.ok) {
    throw new ClientApiError(
      errorMessage(payload, `Could not load clients (${response.status}).`),
      response.status,
    );
  }

  const directory = normalizeClientDirectory(payload);
  if (!directory) {
    throw new ClientApiError("The client service returned an unexpected response.", response.status);
  }
  return directory;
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
  const response = await fetchWithAuth("/clients", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });
  const payload = await readPayload(response);
  if (!response.ok) {
    throw new ClientApiError(
      errorMessage(payload, `Failed to create client (${response.status}).`),
      response.status,
    );
  }
  const created = normalizeClientSummary(payload);
  if (!created) {
    throw new ClientApiError("The client service returned an unexpected response.", response.status);
  }
  return created;
}

export async function updateClient(
  id: string,
  dto: UpdateClientInput,
): Promise<BackendClient> {
  const response = await fetchWithAuth(`/clients/${id}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(dto),
  });
  const payload = await readPayload(response);
  if (!response.ok) {
    throw new ClientApiError(
      errorMessage(payload, `Failed to update client (${response.status}).`),
      response.status,
    );
  }
  const updated = normalizeClientSummary(payload);
  if (!updated) {
    throw new ClientApiError("The client service returned an unexpected response.", response.status);
  }
  return updated;
}

export async function deleteClient(id: string): Promise<void> {
  const response = await fetchWithAuth(`/clients/${id}`, { method: "DELETE" });
  if (!response.ok) {
    const payload = await readPayload(response);
    throw new ClientApiError(
      errorMessage(payload, `Failed to delete client (${response.status}).`),
      response.status,
    );
  }
}

