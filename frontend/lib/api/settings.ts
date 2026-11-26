import { clearAuthSession, restoreAuthSession } from "../auth/auth-api";
import { cachedRequest, invalidateRequestCache } from "./request-cache";
import { SessionExpiredError } from "../../services/settings";

const API_BASE_URL = (
  process.env.NEXT_PUBLIC_API_BASE_URL ?? "https://staging.invoicexd.com/api/v1"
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

function getResponseMessage(payload: unknown, status: number): string {
  if (isRecord(payload)) {
    const message = payload.message;
    if (typeof message === "string" && message.trim()) return message;
    if (Array.isArray(message) && message.every((item) => typeof item === "string")) {
      return message.join(" ");
    }
  }
  if (status === 403) return "You do not have permission to change the workspace name.";
  return `Workspace request failed (${status}).`;
}

export async function fetchUserProfile(): Promise<UserProfile | null> {
  try {
    const session = await restoreAuthSession();
    if (!session) return null;
    const { user, accessToken } = session;
    const name = user.fullName.trim() || user.email.split("@")[0];

    const org = await cachedRequest(`profile-org:${user.id}`, async () => {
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
                if (typeof organization.id === "string") organizationId = organization.id;
                if (typeof organization.name === "string") orgName = organization.name;
              }
              if (isRecord(role)) {
                if (typeof role.code === "string") organizationRole = role.code;
                else if (typeof role.name === "string") organizationRole = role.name;
              }
            }
          }
        }
      } catch {
        orgName = undefined;
      }
      return { organizationId, organizationName: orgName, organizationRole };
    });

    return {
      userId: user.id,
      email: user.email,
      name,
      photoURL: user.photoURL,
      ...org,
    };
  } catch {
    return null;
  }
}

export async function updateOrganizationName(
  organizationId: string,
  name: string,
): Promise<string> {
  const session = await restoreAuthSession();
  if (!session) {
    clearAuthSession();
    throw new SessionExpiredError();
  }

  const normalizedName = name.trim();
  if (!normalizedName || normalizedName.length > 160) {
    throw new Error("Business name must be between 1 and 160 characters.");
  }

  let response: Response;
  try {
    response = await fetch(
      `${API_BASE_URL}/organizations/${encodeURIComponent(organizationId)}`,
      {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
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
    if (response.status === 401) {
      clearAuthSession();
      throw new SessionExpiredError();
    }
    throw new Error(getResponseMessage(payload, response.status));
  }
  if (!isRecord(payload) || typeof payload.name !== "string") {
    throw new Error("The workspace service returned an unexpected response.");
  }
  return payload.name;
}

export async function updateWorkspaceBranding(
  organizationId: string,
  name: string,
  brandTagline: string,
): Promise<{ businessName: string; brandTagline: string }> {
  const session = await restoreAuthSession();
  if (!session) {
    clearAuthSession();
    throw new SessionExpiredError();
  }

  const normalizedName = name.trim();
  const normalizedTagline = brandTagline.trim();
  if (!normalizedName || normalizedName.length > 160) {
    throw new Error("Business name must be between 1 and 160 characters.");
  }
  if (normalizedTagline.length > 255) {
    throw new Error("Brand tagline must be 255 characters or fewer.");
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/organizations/branding`, {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${session.accessToken}`,
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify({ name: normalizedName, brandTagline: normalizedTagline }),
    });
  } catch {
    throw new Error("Could not reach the workspace service. Check your connection and try again.");
  }

  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401) {
      clearAuthSession();
      throw new SessionExpiredError();
    }
    throw new Error(getResponseMessage(payload, response.status));
  }
  if (
    !isRecord(payload) ||
    typeof payload.businessName !== "string" ||
    typeof payload.brandTagline !== "string" ||
    (organizationId && payload.organizationId !== organizationId)
  ) {
    throw new Error("The workspace service returned an unexpected response.");
  }
  return { businessName: payload.businessName, brandTagline: payload.brandTagline };
}

export { getSettings, updateSettings, type WorkspaceSettingsData } from "../../services/settings";
