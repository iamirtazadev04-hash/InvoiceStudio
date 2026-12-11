import { clearAuthSession, getValidAccessToken } from "../auth/auth-api";
import type {
  NotificationItem,
  NotificationPayload,
  NotificationsResponse,
} from "../notifications/types";

const API_BASE_URL = "/api/v1";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePayload(value: unknown): NotificationPayload | null {
  if (!isRecord(value)) {
    return null;
  }
  return value as NotificationPayload;
}

function parseNotification(value: unknown): NotificationItem | null {
  if (!isRecord(value)) {
    return null;
  }
  if (
    typeof value.id !== "string" ||
    typeof value.type !== "string" ||
    typeof value.status !== "string" ||
    typeof value.createdAt !== "string"
  ) {
    return null;
  }
  if (value.readAt !== null && typeof value.readAt !== "string") {
    return null;
  }

  return {
    id: value.id,
    type: value.type,
    status: value.status as NotificationItem["status"],
    payload: parsePayload(value.payload),
    createdAt: value.createdAt,
    readAt: value.readAt as string | null,
  };
}

export function parseNotificationsResponse(value: unknown): NotificationsResponse {
  if (!isRecord(value) || !Array.isArray(value.items)) {
    throw new Error("Unexpected notifications response.");
  }
  if (typeof value.unreadCount !== "number" || !Number.isFinite(value.unreadCount)) {
    throw new Error("Unexpected unread count.");
  }

  const items = value.items
    .map(parseNotification)
    .filter((item): item is NotificationItem => item !== null);

  if (items.length !== value.items.length) {
    throw new Error("Unexpected notification item.");
  }

  return { items, unreadCount: value.unreadCount };
}

function networkError(): Error {
  return new Error("Unable to reach the notifications service. Please try again.");
}

export async function getNotifications(signal?: AbortSignal): Promise<NotificationsResponse> {
  const token = await getValidAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  try {
    const response = await fetch(`${API_BASE_URL}/notifications`, {
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
      signal,
    });

    if (response.status === 401) {
      clearAuthSession();
      throw new Error("Your session has expired. Please sign in again.");
    }

    const payload = await response.json().catch(() => null);

    if (!response.ok) {
      const message =
        payload && isRecord(payload) && typeof payload.message === "string"
          ? payload.message
          : `Failed to load notifications (${response.status})`;
      throw new Error(message);
    }

    return parseNotificationsResponse(payload);
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") {
      throw error;
    }
    if (error instanceof Error) {
      throw error;
    }
    throw networkError();
  }
}

export async function markNotificationAsRead(id: string): Promise<void> {
  if (!id) {
    throw new Error("Notification id is required.");
  }

  const token = await getValidAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  try {
    const response = await fetch(`${API_BASE_URL}/notifications/${encodeURIComponent(id)}/read`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    });

    if (response.status === 401) {
      clearAuthSession();
      throw new Error("Your session has expired. Please sign in again.");
    }

    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
      const message = isRecord(payload) && typeof payload.message === "string"
        ? payload.message
        : `Failed to mark notification as read (${response.status})`;
      const correlationId = response.headers.get("X-Correlation-Id");
      throw new Error(correlationId ? `${message} (reference: ${correlationId})` : message);
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw networkError();
  }
}

export async function markAllNotificationsAsRead(): Promise<void> {
  const token = await getValidAccessToken();
  if (!token) {
    throw new Error("Your session has expired. Please sign in again.");
  }

  try {
    const response = await fetch(`${API_BASE_URL}/notifications/read-all`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${token}` },
      credentials: "include",
    });

    if (response.status === 401) {
      clearAuthSession();
      throw new Error("Your session has expired. Please sign in again.");
    }

    if (!response.ok) {
      throw new Error(`Failed to mark all notifications as read (${response.status})`);
    }
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw networkError();
  }
}
