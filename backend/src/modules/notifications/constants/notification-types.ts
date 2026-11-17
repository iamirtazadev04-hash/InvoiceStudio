export const NOTIFICATION_TYPES = {
  INVOICE_CREATED: 'INVOICE_CREATED',
} as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[keyof typeof NOTIFICATION_TYPES];
