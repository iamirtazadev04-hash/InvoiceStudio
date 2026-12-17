import {
  Injectable,
  Logger,
  OnApplicationBootstrap,
  OnModuleDestroy,
  Optional,
} from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { formatLogEvent } from '../../common/logging/log-redaction';
import { AppConfig } from '../../config/configuration';
import { PrismaService } from '../../database/prisma.service';
import { AuthMailService } from '../auth/services/auth-mail.service';
import { createPublicInvoiceToken } from './public-invoice-token';

const DAY_MS = 24 * 60 * 60 * 1000;
/** The friendly reminder goes out this many days before the due date. */
export const DAYS_BEFORE_DUE = 3;
/** After the due date, a reminder goes out this often until the invoice is paid. */
export const OVERDUE_EVERY_DAYS = 3;
/** No reminder in the first day after the invoice was sent. */
const QUIET_AFTER_SENT_MS = DAY_MS;
/** The job runs hourly; this slack keeps "every 3 days" from slipping an hour each time. */
const SLACK_MS = 2 * 60 * 60 * 1000;
const RUN_EVERY_MS = 60 * 60 * 1000;
const FIRST_RUN_DELAY_MS = 2 * 60 * 1000;
const BATCH_SIZE = 200;
const REMINDABLE_STATUSES = [InvoiceStatus.SENT, InvoiceStatus.VIEWED, InvoiceStatus.OVERDUE];

export type ReminderKind = 'upcoming' | 'overdue';

function startOfUtcDay(date: Date): number {
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

/**
 * Decides whether an unpaid invoice needs a reminder now. Days are whole UTC
 * calendar days, so an invoice due on the 14th is overdue from the 15th.
 */
export function reminderKind(
  invoice: { dueAt: Date; sentAt: Date | null; lastReminderAt: Date | null },
  now: Date,
): ReminderKind | null {
  if (invoice.sentAt && now.getTime() - invoice.sentAt.getTime() < QUIET_AFTER_SENT_MS) {
    return null;
  }
  const dueDay = startOfUtcDay(invoice.dueAt);
  const daysLeft = Math.round((dueDay - startOfUtcDay(now)) / DAY_MS);
  const last = invoice.lastReminderAt?.getTime() ?? null;

  if (daysLeft >= 1) {
    if (daysLeft > DAYS_BEFORE_DUE) return null;
    // One friendly reminder in the window before the due date.
    const windowStart = dueDay - DAYS_BEFORE_DUE * DAY_MS;
    return last === null || last < windowStart ? 'upcoming' : null;
  }
  if (daysLeft === 0) return null;

  // Overdue: the first one right away, then every few days.
  if (last === null || last < dueDay + DAY_MS) return 'overdue';
  return now.getTime() - last >= OVERDUE_EVERY_DAYS * DAY_MS - SLACK_MS ? 'overdue' : null;
}

/** When the next reminder for an unpaid invoice is due, mirroring reminderKind. Never earlier than now. */
export function nextReminderAt(
  invoice: { dueAt: Date; sentAt: Date | null; lastReminderAt: Date | null },
  now: Date,
): { at: Date; kind: ReminderKind } {
  const dueDay = startOfUtcDay(invoice.dueAt);
  const last = invoice.lastReminderAt?.getTime() ?? null;
  const quietEnds = invoice.sentAt ? invoice.sentAt.getTime() + QUIET_AFTER_SENT_MS : 0;
  const windowStart = dueDay - DAYS_BEFORE_DUE * DAY_MS;
  const firstOverdue = dueDay + DAY_MS;
  const nowMs = now.getTime();
  const result = (at: number, kind: ReminderKind) => ({ at: new Date(Math.max(at, quietEnds, nowMs)), kind });

  if (nowMs < firstOverdue) {
    if (last === null || last < windowStart) return result(windowStart, 'upcoming');
    return result(firstOverdue, 'overdue');
  }
  if (last === null || last < firstOverdue) return result(nowMs, 'overdue');
  return result(last + OVERDUE_EVERY_DAYS * DAY_MS - SLACK_MS, 'overdue');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(amount: Prisma.Decimal, currency: string): string {
  const value = Number(amount.toString());
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(value);
  } catch {
    return `${currency} ${value.toFixed(2)}`;
  }
}

function formatDay(date: Date): string {
  return new Intl.DateTimeFormat('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

type ReminderEmailInput = {
  kind: ReminderKind;
  clientName: string;
  businessName: string;
  invoiceNumber: string;
  amount: string;
  dueDate: string;
  link: string;
};

export function reminderEmail(input: ReminderEmailInput): { subject: string; text: string; html: string } {
  const upcoming = input.kind === 'upcoming';
  const subject = upcoming
    ? `Friendly reminder: invoice ${input.invoiceNumber} is due on ${input.dueDate}`
    : `Reminder: invoice ${input.invoiceNumber} is past due`;
  const lines = upcoming
    ? [
        `We hope all is well. This is a quick heads-up that invoice ${input.invoiceNumber} for ${input.amount} is due on ${input.dueDate}.`,
        'You can view and download the invoice from the link below.',
      ]
    : [
        `Invoice ${input.invoiceNumber} for ${input.amount} was due on ${input.dueDate} and is still open.`,
        'When you have a moment, please arrange payment. You can view and download the invoice from the link below.',
      ];
  const closing = upcoming
    ? 'If you have already paid, thank you, and please ignore this message.'
    : 'If you have already paid, thank you, and please ignore this message. If anything is unclear, just reply to this email.';

  const text = [
    `Hello ${input.clientName},`,
    '',
    ...lines,
    '',
    `View invoice: ${input.link}`,
    '',
    closing,
    '',
    'Thank you,',
    input.businessName,
  ].join('\n');

  const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f6f4f0;font-family:Arial,Helvetica,sans-serif;color:#2b2722">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;padding:32px">
<tr><td>
<p style="margin:0 0 16px;font-size:15px">Hello ${escapeHtml(input.clientName)},</p>
${lines.map((line) => `<p style="margin:0 0 14px;font-size:15px;line-height:1.55">${escapeHtml(line)}</p>`).join('\n')}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:20px 0;width:100%;background:#f6f4f0;border-radius:8px">
<tr><td style="padding:14px 16px;font-size:14px">Invoice<br><strong>${escapeHtml(input.invoiceNumber)}</strong></td>
<td style="padding:14px 16px;font-size:14px">Amount due<br><strong>${escapeHtml(input.amount)}</strong></td>
<td style="padding:14px 16px;font-size:14px">Due date<br><strong>${escapeHtml(input.dueDate)}</strong></td></tr>
</table>
<p style="margin:0 0 24px"><a href="${escapeHtml(input.link)}" style="display:inline-block;background:#2b2722;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:999px;font-size:14px;font-weight:bold">View invoice</a></p>
<p style="margin:0 0 14px;font-size:13px;color:#6b645c;line-height:1.5">${escapeHtml(closing)}</p>
<p style="margin:0;font-size:14px">Thank you,<br>${escapeHtml(input.businessName)}</p>
</td></tr></table>
</td></tr></table>
</body></html>`;
  return { subject, text, html };
}

/**
 * Emails clients about unpaid invoices: once shortly before the due date, then
 * every few days after it until the invoice is paid or cancelled.
 */
@Injectable()
export class InvoiceRemindersService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(InvoiceRemindersService.name);
  private timer: NodeJS.Timeout | null = null;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    @Optional() private readonly mail?: AuthMailService,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.invoiceRemindersEnabled || !this.mail) return;
    const run = () => void this.runOnce().catch(() => undefined);
    this.timer = setTimeout(() => {
      run();
      this.timer = setInterval(run, RUN_EVERY_MS);
      this.timer.unref();
    }, FIRST_RUN_DELAY_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  /** Sends every reminder that is due now. Returns how many were sent. */
  async runOnce(now = new Date()): Promise<number> {
    if (this.running || !this.mail) return 0;
    this.running = true;
    let sent = 0;
    try {
      // Reading across workspaces uses the read-only platform policy.
      const candidates = await this.prisma.withPlatformAdmin('', (transaction) =>
        transaction.invoice.findMany({
          where: {
            status: { in: REMINDABLE_STATUSES },
            balanceDue: { gt: 0 },
            clientEmail: { not: null },
            organization: { remindersEnabled: true },
            dueAt: { lte: new Date(now.getTime() + (DAYS_BEFORE_DUE + 1) * DAY_MS) },
          },
          orderBy: { dueAt: 'asc' },
          take: BATCH_SIZE,
          select: {
            id: true,
            organizationId: true,
            invoiceNumber: true,
            clientName: true,
            clientEmail: true,
            currency: true,
            balanceDue: true,
            dueAt: true,
            sentAt: true,
            lastReminderAt: true,
            publicLinkVersion: true,
            organization: { select: { name: true } },
          },
        }),
      );

      for (const invoice of candidates) {
        const kind = reminderKind(invoice, now);
        if (!kind || !invoice.clientEmail) continue;
        try {
          if (await this.sendReminder(invoice, kind, now)) sent += 1;
        } catch (error) {
          this.logger.warn(formatLogEvent({
            event: 'invoice_reminder_failed',
            invoiceId: invoice.id,
            errorName: error instanceof Error ? error.name : 'UnknownError',
          }));
        }
      }
      if (sent > 0) {
        this.logger.log(formatLogEvent({ event: 'invoice_reminders_sent', count: sent }));
      }
      return sent;
    } finally {
      this.running = false;
    }
  }

  private async sendReminder(
    invoice: {
      id: string;
      organizationId: string;
      invoiceNumber: string;
      clientName: string;
      clientEmail: string | null;
      currency: string;
      balanceDue: Prisma.Decimal;
      dueAt: Date;
      lastReminderAt: Date | null;
      publicLinkVersion: number;
      organization: { name: string };
    },
    kind: ReminderKind,
    now: Date,
  ): Promise<boolean> {
    // Claim the reminder first: if the invoice was paid in the meantime, or
    // another server already sent this one, nothing is sent.
    const claimed = await this.prisma.withOrganization(invoice.organizationId, undefined, async (transaction) => {
      const result = await transaction.invoice.updateMany({
        where: {
          id: invoice.id,
          status: { in: REMINDABLE_STATUSES },
          balanceDue: { gt: 0 },
          lastReminderAt: invoice.lastReminderAt,
        },
        data: { lastReminderAt: now, reminderCount: { increment: 1 } },
      });
      if (result.count !== 1) return null;
      const settings = await transaction.workspaceSettings.findUnique({
        where: { organizationId: invoice.organizationId },
        select: { businessName: true },
      });
      return { businessName: settings?.businessName?.trim() || invoice.organization.name };
    });
    if (!claimed || !invoice.clientEmail) return false;

    const token = createPublicInvoiceToken(
      invoice.id,
      this.config.publicInvoiceTokenSecret,
      this.config.publicInvoiceTokenTtlSeconds,
      now.getTime(),
      invoice.publicLinkVersion,
    );
    const link = `${this.config.appPublicUrl.replace(/\/+$/, '')}/public/${token}?pdf=1`;
    const email = reminderEmail({
      kind,
      clientName: invoice.clientName,
      businessName: claimed.businessName,
      invoiceNumber: invoice.invoiceNumber,
      amount: formatMoney(invoice.balanceDue, invoice.currency),
      dueDate: formatDay(invoice.dueAt),
      link,
    });

    // Inside the workspace so its own mail settings and reply-to address apply.
    await this.prisma.withOrganization(
      invoice.organizationId,
      undefined,
      async (transaction) => {
        await this.mail!.sendEmail({ organizationId: invoice.organizationId, to: invoice.clientEmail!, ...email });
        await transaction.invoiceActivityLog.create({
          data: {
            organizationId: invoice.organizationId,
            invoiceId: invoice.id,
            action: 'INVOICE_REMINDER_SENT',
            details: { kind, to: invoice.clientEmail },
          },
        });
      },
      { timeout: 60_000 },
    );
    return true;
  }
}
