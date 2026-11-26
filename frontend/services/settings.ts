import { clearAuthSession, restoreAuthSession } from "../lib/auth/auth-api";
import { cachedRequest, invalidateRequestCache } from "../lib/api/request-cache";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://staging.invoicexd.com/api/v1"
).replace(/\/+$/, "");

export interface WorkspaceSettingsData {
  businessName?: string | null;
  brandTagline?: string | null;
  email?: string | null;
  phone?: string | null;
  address?: string | null;
  taxId?: string | null;
  logoUrl?: string | null;
  defaultCurrency?: string | null;
  defaultTaxRate?: number | null;
  invoicePrefix?: string | null;
  defaultNotes?: string | null;
}

export class SessionExpiredError extends Error {
  constructor() {
    super("Your session has expired. Please sign in again.");
    this.name = "SessionExpiredError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getResponseMessage(payload: unknown, status: number): string {
  if (isRecord(payload)) {
    const message = payload.message;
    if (typeof message === "string" && message.trim()) return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(" ");
    }
  }
  if (status === 403) {
    return "You do not have permission to change these settings.";
  }
  return `Settings request failed (${status}).`;
}

function toSettingsData(payload: unknown): WorkspaceSettingsData {
  if (!isRecord(payload)) throw new Error("The settings service returned an unexpected response.");
  const text = (key: keyof WorkspaceSettingsData): string | null => {
    const value = payload[key];
    return typeof value === "string" ? value : null;
  };
  const rate = payload.defaultTaxRate;
  return {
    businessName: text("businessName"),
    brandTagline: text("brandTagline"),
    email: text("email"),
    phone: text("phone"),
    address: text("address"),
    taxId: text("taxId"),
    logoUrl: text("logoUrl"),
    defaultCurrency: text("defaultCurrency"),
    defaultTaxRate: typeof rate === "number" && Number.isFinite(rate) ? rate : null,
    invoicePrefix: text("invoicePrefix"),
    defaultNotes: text("defaultNotes"),
  };
}

async function settingsFetch(path: string, init?: RequestInit): Promise<Response> {
  const session = await restoreAuthSession();
  if (!session) {
    clearAuthSession();
    throw new SessionExpiredError();
  }
  return fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      Authorization: `Bearer ${session.accessToken}`,
      ...init?.headers,
    },
    credentials: "include",
  });
}

async function readPayload(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new Error("The settings service returned an unreadable response.");
  }
}

function handleFailure(response: Response, payload: unknown): never {
  if (response.status === 401) {
    clearAuthSession();
    throw new SessionExpiredError();
  }
  throw new Error(getResponseMessage(payload, response.status));
}

export async function getSettings(signal?: AbortSignal): Promise<WorkspaceSettingsData> {
  if (signal) {
    let response: Response;
    try {
      response = await settingsFetch("/settings", { signal });
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") throw error;
      if (error instanceof SessionExpiredError) throw error;
      throw new Error("Could not reach the settings service. Check your connection.");
    }

    const payload = await readPayload(response);
    if (!response.ok) handleFailure(response, payload);
    return toSettingsData(payload);
  }

  return cachedRequest("settings", async () => {
    let response: Response;
    try {
      response = await settingsFetch("/settings");
    } catch (error) {
      if (error instanceof SessionExpiredError) throw error;
      throw new Error("Could not reach the settings service. Check your connection.");
    }

    const payload = await readPayload(response);
    if (!response.ok) handleFailure(response, payload);
    return toSettingsData(payload);
  });
}

export async function updateSettings(
  data: WorkspaceSettingsData,
  signal?: AbortSignal,
): Promise<WorkspaceSettingsData> {
  let response: Response;
  try {
    response = await settingsFetch("/settings", {
      method: "PATCH",
      body: JSON.stringify(data),
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    if (error instanceof SessionExpiredError) throw error;
    throw new Error("Could not reach the settings service to update.");
  }

  const payload = await readPayload(response);
  if (!response.ok) handleFailure(response, payload);
  invalidateRequestCache("settings");
  return toSettingsData(payload);
}
