import { clearAuthSession, getValidAccessToken } from "../auth/auth-api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "/api/v1"
).replace(/\/+$/, "");

export type DashboardMetric = { amount: number; count: number; byCurrency?: Record<string, number> };
export type DashboardStats = {
  currency: string;
  totalReceivables: DashboardMetric;
  paidThisMonth: DashboardMetric;
  pendingInvoices: DashboardMetric;
  overdueAccounts: DashboardMetric;
  asOf: string;
};

export async function fetchDashboardStats(signal?: AbortSignal): Promise<DashboardStats> {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/dashboard/stats`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("Could not load dashboard stats. Check your connection and try again.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) clearAuthSession();
    const message =
      payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
        ? payload.message
        : `Could not load dashboard stats (${response.status}).`;
    throw new Error(message);
  }
  return payload as DashboardStats;
}
