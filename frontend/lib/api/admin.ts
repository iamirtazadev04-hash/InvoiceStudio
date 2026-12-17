import { clearAuthSession, getCachedAuthUser, getValidAccessToken } from "../auth/auth-api";

const API_BASE_URL = "/api/v1";

export type AdminAccess = { superAdmin: boolean; workspaceAdmin: boolean; role: string };

export type LoginEntry = {
  id: string;
  fullName: string;
  email: string;
  userAgent: string | null;
  ipAddress?: string | null;
  workspace?: string | null;
  loginAt: string;
  logoutAt: string | null;
  endedBy: "signed_out" | "expired" | null;
  active: boolean;
};

export type WorkspaceAdminData = {
  workspace: { name: string; createdAt: string | null };
  counts: { members: number; clients: number; invoices: number };
  members: Array<{
    id: string;
    fullName: string;
    email: string;
    status: string;
    role: string;
    joinedAt: string;
    lastLoginAt: string | null;
  }>;
  logins: LoginEntry[];
};

export type SystemOverview = {
  users: number;
  workspaces: number;
  clients: number;
  invoices: number;
  activeSessions: number;
  signups7: number;
  signups30: number;
  logins24h: number;
};

export type SystemStats = {
  users: number;
  verified: number;
  unverified: number;
  unverifiedOld: number;
  signups30: number;
  workspaces: number;
  invoices: number;
  statuses: Array<{ status: string; count: number }>;
  amounts: Array<{ currency: string; invoiced: number; paid: number }>;
  daily: Array<{ date: string; created: number; paid: number }>;
  weeklyUsers: Array<{ weekStart: string; users: number }>;
  topWorkspaces: Array<{ name: string; invoices: number }>;
};

export type SystemReminders = {
  workspaces: number;
  scheduled: Array<{
    id: string;
    invoiceNumber: string;
    clientName: string;
    workspace: string | null;
    dueAt: string;
    kind: "upcoming" | "overdue";
    nextAt: string;
    reminderCount: number;
  }>;
  sent: Array<{
    id: string;
    invoiceNumber: string;
    clientName: string;
    workspace: string | null;
    status: string;
    lastReminderAt: string;
    reminderCount: number;
  }>;
};

export type SystemUser = {
  id: string;
  fullName: string;
  email: string;
  status: string;
  emailVerifiedAt: string | null;
  createdAt: string;
  workspaces: Array<{ name: string; role: string }>;
  lastLoginAt: string | null;
};

export type SystemWorkspace = {
  id: string;
  name: string;
  createdAt: string;
  _count: { memberships: number; clients: number; invoices: number };
};

export type SystemInvoice = {
  id: string;
  invoiceNumber: string;
  status: string;
  currency: string;
  totalAmount: string | number;
  clientName: string;
  createdAt: string;
  organization: { name: string } | null;
};

async function adminGet<T>(path: string, signal?: AbortSignal): Promise<T> {
  const token = await getValidAccessToken();
  if (!token) throw new Error("Your session has expired. Please sign in again.");
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/admin/${path}`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      cache: "no-store",
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") throw error;
    throw new Error("Could not load admin data. Check your connection and try again.");
  }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) clearAuthSession();
    const message =
      payload && typeof payload === "object" && "message" in payload && typeof payload.message === "string"
        ? payload.message
        : `Could not load admin data (${response.status}).`;
    throw new Error(message);
  }
  return payload as T;
}

// One lookup per signed-in user, shared by the sidebar and the admin page.
let accessCache: { userId: string; promise: Promise<AdminAccess> } | null = null;

const ACCESS_STORAGE_KEY = "invoicestudio_admin_access";

/** The last known access of the signed-in user, so the sidebar can draw the Admin link on the first paint. */
export function readCachedAdminAccess(): AdminAccess | null {
  try {
    const userId = getCachedAuthUser()?.id;
    const saved = JSON.parse(window.localStorage.getItem(ACCESS_STORAGE_KEY) ?? "null") as
      | { userId?: string; access?: AdminAccess }
      | null;
    return userId && saved?.userId === userId && saved.access ? saved.access : null;
  } catch {
    return null;
  }
}

export function fetchAdminAccess(): Promise<AdminAccess> {
  const userId = getCachedAuthUser()?.id ?? "";
  if (!accessCache || accessCache.userId !== userId) {
    const promise = adminGet<AdminAccess>("access")
      .then((access) => {
        try {
          window.localStorage.setItem(ACCESS_STORAGE_KEY, JSON.stringify({ userId, access }));
        } catch {
          // Storage is only a cache.
        }
        return access;
      })
      .catch((error: unknown) => {
        accessCache = null;
        throw error;
      });
    accessCache = { userId, promise };
  }
  return accessCache.promise;
}

export const fetchWorkspaceAdmin = (signal?: AbortSignal) => adminGet<WorkspaceAdminData>("workspace", signal);
export const fetchSystemOverview = (signal?: AbortSignal) => adminGet<SystemOverview>("system/overview", signal);
export const fetchSystemStats = (signal?: AbortSignal) => adminGet<SystemStats>("system/stats", signal);
export const fetchSystemReminders = (signal?: AbortSignal) => adminGet<SystemReminders>("system/reminders", signal);
export const fetchSystemUsers = (search: string, signal?: AbortSignal) =>
  adminGet<SystemUser[]>(`system/users${search.trim() ? `?search=${encodeURIComponent(search.trim())}` : ""}`, signal);
export const fetchSystemLogins = (signal?: AbortSignal) => adminGet<LoginEntry[]>("system/logins", signal);
export const fetchSystemWorkspaces = (signal?: AbortSignal) => adminGet<SystemWorkspace[]>("system/workspaces", signal);
export const fetchSystemInvoices = (signal?: AbortSignal) => adminGet<SystemInvoice[]>("system/invoices", signal);
