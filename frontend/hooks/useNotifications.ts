"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getNotifications,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../lib/api/notifications";
import type { NotificationItem } from "../lib/notifications/types";

const POLL_INTERVAL_MS = 60_000;

type LoadStatus = "loading" | "ready" | "error";

export function useNotifications() {
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [status, setStatus] = useState<LoadStatus>("loading");
  const [error, setError] = useState<string | null>(null);

  const controllerRef = useRef<AbortController | null>(null);
  const inFlightRef = useRef(false);

  const refresh = useCallback(async () => {
    if (inFlightRef.current) {
      return;
    }

    inFlightRef.current = true;
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setStatus((current) => (current === "ready" ? current : "loading"));

    try {
      const result = await getNotifications(controller.signal);
      // Only "invoice paid" events are shown; this also hides older notification types
      // if the API still returns them.
      const paid = result.items.filter((item) => item.type === "INVOICE_PAID");
      setItems(paid);
      setUnreadCount(paid.filter((item) => item.status === "UNREAD").length);
      setStatus("ready");
      setError(null);
    } catch (caught) {
      if (controller.signal.aborted) {
        return;
      }
      setError(caught instanceof Error ? caught.message : "Unable to load notifications.");
      setStatus("error");
    } finally {
      inFlightRef.current = false;
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    }
  }, []);

  useEffect(() => {
    void refresh();
    const interval = window.setInterval(() => void refresh(), POLL_INTERVAL_MS);
    const onFocus = () => void refresh();

    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", onFocus);
      controllerRef.current?.abort();
    };
  }, [refresh]);

  const markRead = useCallback(
    async (id: string) => {
      const target = items.find((item) => item.id === id);
      await markNotificationAsRead(id);
      const readAt = new Date().toISOString();
      setItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, status: "READ" as const, readAt } : item,
        ),
      );
      if (target && target.status === "UNREAD") {
        setUnreadCount((count) => Math.max(0, count - 1));
      }
    },
    [items],
  );

  const markAllRead = useCallback(async () => {
    await markAllNotificationsAsRead();
    const readAt = new Date().toISOString();
    setItems((current) =>
      current.map((item) =>
        item.status === "UNREAD" ? { ...item, status: "READ" as const, readAt } : item,
      ),
    );
    setUnreadCount(0);
  }, []);

  return {
    items,
    unreadCount,
    status,
    error,
    refresh,
    markRead,
    markAllRead,
  };
}
