import { InvoiceStatus, Prisma } from '@prisma/client';

export const UNPAID_INVOICE_STATUSES: InvoiceStatus[] = [
  InvoiceStatus.DRAFT,
  InvoiceStatus.SENT,
  InvoiceStatus.VIEWED,
  InvoiceStatus.OVERDUE,
];

export const BILLED_INVOICE_STATUSES: InvoiceStatus[] = [
  InvoiceStatus.SENT,
  InvoiceStatus.VIEWED,
  InvoiceStatus.OVERDUE,
  InvoiceStatus.PAID,
];

export function overdueInvoiceWhere(now: Date): Prisma.InvoiceWhereInput {
  return {
    dueAt: { lt: now },
    status: { in: UNPAID_INVOICE_STATUSES },
  };
}

export function pendingInvoiceWhere(now: Date): Prisma.InvoiceWhereInput {
  return {
    dueAt: { gte: now },
    status: {
      in: [InvoiceStatus.DRAFT, InvoiceStatus.SENT, InvoiceStatus.VIEWED],
    },
  };
}

export function isOverdueInvoice(
  invoice: { status: InvoiceStatus; dueAt: Date },
  now: Date,
): boolean {
  return (
    UNPAID_INVOICE_STATUSES.includes(invoice.status) &&
    invoice.dueAt.getTime() < now.getTime()
  );
}
