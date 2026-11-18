import { expect, test } from "playwright/test";
import { parseNotificationsResponse } from "./notifications";

test("notifications response keeps backend items and unread count", () => {
  const result = parseNotificationsResponse({
    items: [
      {
        id: "notification-1",
        type: "INVOICE_CREATED",
        status: "UNREAD",
        payload: { invoiceNumber: "INV-2026-000001" },
        createdAt: "2026-11-17T10:00:00.000Z",
        readAt: null,
      },
    ],
    unreadCount: 1,
  });

  expect(result.unreadCount).toBe(1);
  expect(result.items[0].type).toBe("INVOICE_CREATED");
  expect(result.items[0].payload?.invoiceNumber).toBe("INV-2026-000001");
});

test("notifications response rejects invalid payloads", () => {
  expect(() => parseNotificationsResponse({ items: {}, unreadCount: 0 })).toThrow(
    "Unexpected notifications response.",
  );
  expect(() =>
    parseNotificationsResponse({
      items: [{ id: "n1", type: "INVOICE_CREATED", status: "UNREAD", createdAt: "bad-read-at", readAt: 1 }],
      unreadCount: 1,
    }),
  ).toThrow("Unexpected notification item.");
});

test("notifications response does not invent demo data", () => {
  const result = parseNotificationsResponse({ items: [], unreadCount: 0 });

  expect(result.items).toEqual([]);
  expect(result.unreadCount).toBe(0);
});
