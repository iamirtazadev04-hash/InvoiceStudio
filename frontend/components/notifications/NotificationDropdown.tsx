"use client";

import type { NotificationItem as NotificationItemType } from "../../lib/notifications/types";
import NotificationItem from "./NotificationItem";
import { Skeleton } from "../ui/Skeleton";
import styles from "./NotificationDropdown.module.css";

interface NotificationDropdownProps {
  items: NotificationItemType[];
  unreadCount: number;
  status: "loading" | "ready" | "error";
  error: string | null;
  onRefresh: () => Promise<void>;
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
  onClose: () => void;
}

export default function NotificationDropdown({
  items,
  unreadCount,
  status,
  error,
  onRefresh,
  onMarkRead,
  onMarkAllRead,
  onClose,
}: NotificationDropdownProps) {
  return (
    <div className={styles.dropdown} role="menu" aria-label="Notifications">
      <div className={styles.header}>
        <div>
          <p className={styles.heading}>Notifications</p>
          <p className={styles.subheading}>
            {unreadCount > 0 ? `${unreadCount} unread` : "You are all caught up"}
          </p>
        </div>
        <div className={styles.headerActions}>
          {unreadCount > 0 ? (
            <button
              type="button"
              className={styles.markAll}
              onClick={() => void onMarkAllRead()}
            >
              Mark all as read
            </button>
          ) : null}
          <button
            type="button"
            className={styles.close}
            aria-label="Close notifications"
            onClick={onClose}
          >
            <svg viewBox="0 0 20 20" width="15" height="15" fill="none" aria-hidden="true">
              <path
                d="m5 5 10 10M15 5 5 15"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {status === "loading" ? (
        <div className={styles.skeletonList} role="status" aria-label="Loading notifications">
          {Array.from({ length: 3 }, (_, idx) => (
            <div key={`notif-skeleton-${idx}`} className={styles.skeletonRow} aria-hidden="true">
              <Skeleton width={8} height={8} radius={999} style={{ marginTop: 4 }} />
              <div className={styles.skeletonCopy}>
                <Skeleton width={idx === 1 ? "72%" : "86%"} height={12} />
                <Skeleton width="42%" height={10} />
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {status === "error" ? (
        <div className={styles.state} role="alert">
          <p className={styles.errorText}>{error ?? "Unable to load notifications."}</p>
          <button type="button" className={styles.retry} onClick={() => void onRefresh()}>
            Retry
          </button>
        </div>
      ) : null}

      {status === "ready" && items.length === 0 ? (
        <div className={styles.empty}>
          <span className={styles.emptyIcon} aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
              <path
                d="M18 8a6 6 0 1 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <path
                d="M10 21h4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <p className={styles.emptyTitle}>No notifications yet.</p>
          <p className={styles.emptyText}>New invoice activity will appear here.</p>
        </div>
      ) : null}

      {status === "ready" && items.length > 0 ? (
        <ul className={styles.list}>
          {items.map((notification) => (
            <NotificationItem
              key={notification.id}
              notification={notification}
              onMarkRead={onMarkRead}
            />
          ))}
        </ul>
      ) : null}
    </div>
  );
}
