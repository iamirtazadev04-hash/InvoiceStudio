"use client";

import { useEffect, useRef, useState } from "react";
import { useNotifications } from "../../hooks/useNotifications";
import NotificationDropdown from "./NotificationDropdown";
import styles from "./NotificationBell.module.css";

interface NotificationBellProps {
  className?: string;
  iconClassName?: string;
}

export default function NotificationBell({
  className,
  iconClassName,
}: NotificationBellProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const notifications = useNotifications();

  useEffect(() => {
    if (!open) {
      return;
    }

    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const badge = notifications.unreadCount > 99 ? "99+" : String(notifications.unreadCount);

  return (
    <div ref={rootRef} className={styles.root}>
      <button
        type="button"
        className={`${styles.button} ${className ?? ""}`.trim()}
        aria-label="Notifications"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <img
          src="/figma/dashboard/bell.svg"
          alt=""
          className={`${styles.icon} ${iconClassName ?? ""}`.trim()}
        />
        {notifications.unreadCount > 0 ? (
          <span className={styles.badge} aria-hidden="true">
            {badge}
          </span>
        ) : null}
        <span className={styles.screenReader}>
          {notifications.unreadCount > 0
            ? `${notifications.unreadCount} unread notifications`
            : "No unread notifications"}
        </span>
      </button>
      {open ? (
        <NotificationDropdown
          items={notifications.items}
          unreadCount={notifications.unreadCount}
          status={notifications.status}
          error={notifications.error}
          onRefresh={notifications.refresh}
          onMarkRead={notifications.markRead}
          onMarkAllRead={notifications.markAllRead}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </div>
  );
}
