import { clearAuthSession, getAccessToken } from "../auth/auth-api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://backend-eight-rosy-54.vercel.app/api/v1"
).replace(/\/+$/, "");

export interface UserProfile {
  userId: string;
  email: string;
  name?: string;
  organizationId?: string;
  organizationName?: string;
}

export interface WorkspaceSettings {
  fullName: string;
  businessEmail: string;
  country: string;
  phoneNumber: string;
  timeZone: string;
  dateFormat: string;
  currency: string;
  paymentTerms: string;
  invoicePrefix: string;
  defaultTemplate: string;
  automaticReminders: boolean;
}

const SETTINGS_STORAGE_KEY = "invoicestudio_workspace_settings";

export const DEFAULT_SETTINGS: WorkspaceSettings = {
  fullName: "Jackson Studio",
  businessEmail: "hello@jackson.studio",
  country: "United States",
  phoneNumber: "854-3921068",
  timeZone: "Pacific Time (UTC-08:00)",
  dateFormat: "MMM DD, YYYY",
  currency: "USD — US Dollar",
  paymentTerms: "Net 14 days",
  invoicePrefix: "INV#",
  defaultTemplate: "Classic - Champagne",
  automaticReminders: true,
};

export async function fetchUserProfile(): Promise<UserProfile | null> {
  const token = getAccessToken();
  if (!token) return null;

  try {
    const res = await fetch(`${API_BASE_URL}/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    });

    if (res.status === 401) {
      clearAuthSession();
      return null;
    }

    if (!res.ok) return null;

    const user = await res.json();

    // Also fetch organizations
    let orgName = "Jackson Studio";
    try {
      const orgRes = await fetch(`${API_BASE_URL}/organizations`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      });
      if (orgRes.ok) {
        const orgs = await orgRes.json();
        if (Array.isArray(orgs) && orgs.length > 0 && orgs[0].organization?.name) {
          orgName = orgs[0].organization.name;
        }
      }
    } catch {
      // fallback
    }

    return {
      userId: user.userId ?? user.id,
      email: user.email,
      name: user.name ?? (user.email ? user.email.split("@")[0] : "User"),
      organizationId: user.organizationId,
      organizationName: orgName,
    };
  } catch {
    return null;
  }
}

export function getStoredSettings(): WorkspaceSettings {
  if (typeof window === "undefined") return DEFAULT_SETTINGS;
  try {
    const stored = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!stored) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(stored) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveStoredSettings(settings: WorkspaceSettings): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore local storage errors
  }
}
