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

export async function listClients(search?: string, signal?: AbortSignal): Promise<BackendClient[]> {
  const token = getAccessToken();
  if (!token) {
    return [];
  }

  const query = search ? `?search=${encodeURIComponent(search)}` : "";
  try {
    const response = await fetch(`${API_BASE_URL}/clients${query}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      signal,
    });

    if (response.status === 401) {
      clearAuthSession();
      return [];
    }

    if (!response.ok) {
      return [];
    }

    const data = await response.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

export async function createClient(dto: CreateClientInput): Promise<BackendClient> {
  const token = getAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  const response = await fetch(`${API_BASE_URL}/clients`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    credentials: "include",
    body: JSON.stringify(dto),
  });

  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    if (response.status === 401) {
      clearAuthSession();
    }
    const message =
      payload && typeof payload.message === "string"
        ? payload.message
        : `Failed to create client (${response.status})`;
    throw new Error(message);
  }

  return payload as BackendClient;
}

export async function deleteClient(id: string): Promise<boolean> {
  const token = getAccessToken();
  if (!token) return false;

  const response = await fetch(`${API_BASE_URL}/clients/${id}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
    credentials: "include",
  });

  return response.ok;
}
