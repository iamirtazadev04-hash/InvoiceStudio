import { clearAuthSession, getAccessToken } from "../lib/auth/auth-api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://backend-eight-rosy-54.vercel.app/api/v1"
).replace(/\/+$/, "");

export interface WorkspaceSettingsData {
  businessName?: string | null;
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

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

export async function getSettings(signal?: AbortSignal): Promise<WorkspaceSettingsData> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/settings`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    throw new Error("Could not reach the settings service. Check your connection.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The settings service returned an unreadable response.");
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearAuthSession();
    }
    const message =
      isRecord(payload) && typeof payload.message === "string"
        ? payload.message
        : `Could not load settings (${response.status}).`;
    throw new Error(message);
  }

  return (payload as WorkspaceSettingsData) ?? {};
}

export async function updateSettings(
  data: WorkspaceSettingsData,
): Promise<WorkspaceSettingsData> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/settings`, {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      credentials: "include",
      body: JSON.stringify(data),
    });
  } catch {
    throw new Error("Could not reach the settings service to update.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The settings service returned an unreadable response.");
  }

  if (!response.ok) {
    if (response.status === 401) {
      clearAuthSession();
    }
    const message =
      isRecord(payload) && typeof payload.message === "string"
        ? payload.message
        : `Could not update settings (${response.status}).`;
    throw new Error(message);
  }

  return payload as WorkspaceSettingsData;
}
