export type NotificationStatus = "UNREAD" | "READ" | "ARCHIVED";

export type NotificationType = "INVOICE_CREATED" | (string & {});

export interface NotificationPayload {
  invoiceId?: string;
  invoiceNumber?: string;
  [key: string]: unknown;
}

export interface NotificationItem {
  id: string;
  type: NotificationType;
  status: NotificationStatus;
  payload: NotificationPayload | null;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationsResponse {
  items: NotificationItem[];
  unreadCount: number;
}
