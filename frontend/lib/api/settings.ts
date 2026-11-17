import { getAccessToken, restoreAuthSession } from "../auth/auth-api";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://backend-eight-rosy-54.vercel.app/api/v1"
).replace(/\/+$/, "");

export interface UserProfile {
  userId: string;
  email: string;
  name?: string;
  photoURL?: string;
  organizationId?: string;
  organizationName?: string;
  organizationRole?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getResponseMessage(payload: unknown): string | undefined {
  if (!isRecord(payload)) return undefined;
  const message = payload.message;
  if (typeof message === "string") return message;
  if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
    return message.join(" ");
  }
  return undefined;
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
  fullName: "",
  businessEmail: "",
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
  try {
    const session = await restoreAuthSession();
    if (!session) return null;
    const { user, accessToken } = session;
    const name = user.fullName.trim() || user.email.split("@")[0];

    let orgName: string | undefined;
    let organizationId: string | undefined;
    let organizationRole: string | undefined;
    try {
      const orgRes = await fetch(`${API_BASE_URL}/organizations`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      });
      if (orgRes.ok) {
        const organizations: unknown = await orgRes.json();
        if (Array.isArray(organizations)) {
          const currentMembership = organizations.find(
            (entry: unknown) => isRecord(entry) && isRecord(entry.organization),
          );
          if (isRecord(currentMembership)) {
            const organization = currentMembership.organization;
            const role = currentMembership.role;
            if (isRecord(organization)) {
              if (typeof organization.id === "string") {
                organizationId = organization.id;
              }
              if (typeof organization.name === "string") {
                orgName = organization.name;
              }
            }
            if (isRecord(role)) {
              if (typeof role.name === "string") organizationRole = role.name;
              else if (typeof role.code === "string") organizationRole = role.code;
            }
          }
        }
      }
    } catch {
      // fallback
    }

    return {
      userId: user.id,
      email: user.email,
      name,
      photoURL: user.photoURL,
      organizationId,
      organizationName: orgName,
      organizationRole,
    };
  } catch {
    return null;
  }
}

export async function updateOrganizationName(
  organizationId: string,
  name: string,
): Promise<string> {
  const token = getAccessToken();
  if (!token) throw new Error("Sign in to update workspace branding.");

  const normalizedName = name.trim();
  if (!normalizedName || normalizedName.length > 160) {
    throw new Error("Workspace name must be between 1 and 160 characters.");
  }

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/organizations/${encodeURIComponent(organizationId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        credentials: "include",
        body: JSON.stringify({ name: normalizedName }),
      },
    );
  } catch {
    throw new Error("Could not reach the workspace service. Check your connection and try again.");
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The workspace service returned an unreadable response.");
  }

  if (!response.ok) {
    throw new Error(
      getResponseMessage(payload) ?? `Workspace update failed (${response.status}).`,
    );
  }
  if (!isRecord(payload) || typeof payload.name !== "string") {
    throw new Error("The workspace service returned an unexpected response.");
  }
  return payload.name;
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
