"use client";

import type { NotificationItem as NotificationItemType } from "../../lib/notifications/types";
import styles from "./NotificationItem.module.css";

interface NotificationItemProps {
  notification: NotificationItemType;
  onMarkRead: (id: string) => Promise<void>;
}

function relativeTime(iso: string): string {
  const timestamp = new Date(iso).getTime();
  if (!Number.isFinite(timestamp)) {
    return "";
  }

  const minutes = Math.floor((Date.now() - timestamp) / 60_000);
  if (minutes < 1) {
    return "Just now";
  }
  if (minutes < 60) {
    return `${minutes}m ago`;
  }

  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h ago`;
  }

  const days = Math.floor(hours / 24);
  if (days < 7) {
    return `${days}d ago`;
  }

  return new Date(iso).toLocaleDateString();
}

function notificationCopy(notification: NotificationItemType) {
  const invoiceNumber =
    notification.payload && typeof notification.payload.invoiceNumber === "string"
      ? notification.payload.invoiceNumber
      : null;

  if (notification.type === "INVOICE_CREATED") {
    return {
      title: "Invoice created",
      description: invoiceNumber
        ? `${invoiceNumber} was created successfully.`
        : "A new invoice was created successfully.",
    };
  }

  return {
    title: "Notification",
    description: invoiceNumber
      ? `Update for ${invoiceNumber}.`
      : "You have a new update.",
  };
}

export default function NotificationItem({ notification, onMarkRead }: NotificationItemProps) {
  const unread = notification.status === "UNREAD";
  const { title, description } = notificationCopy(notification);

  return (
    <li className={styles.item}>
      <button
        type="button"
        role="menuitem"
        className={`${styles.button} ${unread ? styles.unread : ""}`}
        onClick={() => void onMarkRead(notification.id)}
        aria-label={`${title}. ${description}`}
      >
        <span className={styles.iconWrap} aria-hidden="true">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none">
            <path
              d="M6 3.5h12v17l-3-2-3 2-3-2-3 2v-17Z"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M9 8h6M9 12h6M9 16h3"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
        </span>
        <span className={styles.content}>
          <span className={styles.titleRow}>
            <span className={styles.title}>{title}</span>
            {unread ? <span className={styles.dot} aria-label="Unread" /> : null}
          </span>
          <span className={styles.description}>{description}</span>
          <span className={styles.time}>{relativeTime(notification.createdAt)}</span>
        </span>
      </button>
    </li>
  );
}
