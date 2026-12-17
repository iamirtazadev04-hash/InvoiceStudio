import { InvoiceStatus, Prisma } from '@prisma/client';
import { InvoiceRemindersService, reminderEmail, reminderKind, nextReminderAt } from './invoice-reminders.service';

const day = (iso: string) => new Date(`${iso}T00:00:00.000Z`);
const at = (iso: string) => new Date(iso);

describe('reminderKind', () => {
  const base = { dueAt: day('2026-12-20'), sentAt: day('2026-12-01'), lastReminderAt: null };

  it('waits until 3 days before the due date', () => {
    expect(reminderKind(base, at('2026-12-16T10:00:00Z'))).toBeNull();
    expect(reminderKind(base, at('2026-12-17T10:00:00Z'))).toBe('upcoming');
  });

  it('sends the friendly reminder once', () => {
    const reminded = { ...base, lastReminderAt: at('2026-12-17T10:00:00Z') };
    expect(reminderKind(reminded, at('2026-12-18T10:00:00Z'))).toBeNull();
    expect(reminderKind(reminded, at('2026-12-20T10:00:00Z'))).toBeNull();
  });

  it('sends the first overdue reminder the day after the due date', () => {
    const reminded = { ...base, lastReminderAt: at('2026-12-17T10:00:00Z') };
    expect(reminderKind(reminded, at('2026-12-21T01:00:00Z'))).toBe('overdue');
  });

  it('repeats every 3 days while unpaid', () => {
    const reminded = { ...base, lastReminderAt: at('2026-12-21T01:00:00Z') };
    expect(reminderKind(reminded, at('2026-12-23T01:00:00Z'))).toBeNull();
    expect(reminderKind(reminded, at('2026-12-24T00:00:00Z'))).toBe('overdue');
  });

  it('stays quiet in the first day after the invoice was sent', () => {
    const fresh = { ...base, sentAt: at('2026-12-18T09:00:00Z') };
    expect(reminderKind(fresh, at('2026-12-18T20:00:00Z'))).toBeNull();
    expect(reminderKind(fresh, at('2026-12-19T10:00:00Z'))).toBe('upcoming');
  });
});

describe('reminderEmail', () => {
  it('escapes client text and includes the link', () => {
    const email = reminderEmail({
      kind: 'overdue',
      clientName: '<b>Ann</b>',
      businessName: 'Studio',
      invoiceNumber: 'INV-1',
      amount: '$500.00',
      dueDate: 'December 20, 2026',
      link: 'https://invoicexd.com/public/t?pdf=1',
    });
    expect(email.subject).toContain('past due');
    expect(email.html).toContain('&lt;b&gt;Ann&lt;/b&gt;');
    expect(email.text).toContain('https://invoicexd.com/public/t?pdf=1');
  });
});

describe('InvoiceRemindersService.runOnce', () => {
  const invoice = {
    id: '11111111-1111-4111-8111-111111111111',
    organizationId: '22222222-2222-4222-8222-222222222222',
    invoiceNumber: 'INV-1',
    clientName: 'Ann',
    clientEmail: 'ann@example.com',
    currency: 'USD',
    balanceDue: new Prisma.Decimal(500),
    dueAt: day('2026-12-20'),
    sentAt: day('2026-12-01'),
    lastReminderAt: null,
    publicLinkVersion: 0,
    organization: { name: 'Studio' },
  };

  function setup(claimCount: number) {
    const transaction = {
      invoice: {
        findMany: jest.fn().mockResolvedValue([invoice]),
        updateMany: jest.fn().mockResolvedValue({ count: claimCount }),
      },
      workspaceSettings: { findUnique: jest.fn().mockResolvedValue({ businessName: 'Acme' }) },
      invoiceActivityLog: { create: jest.fn() },
    };
    const prisma = {
      withPlatformAdmin: jest.fn((_user: string, cb: (tx: unknown) => unknown) => cb(transaction)),
      withOrganization: jest.fn((_org: string, _user: unknown, cb: (tx: unknown) => unknown) => cb(transaction)),
    };
    const config = {
      invoiceRemindersEnabled: true,
      publicInvoiceTokenSecret: 'x'.repeat(40),
      publicInvoiceTokenTtlSeconds: 3600,
      appPublicUrl: 'https://invoicexd.com',
    };
    const mail = { sendEmail: jest.fn().mockResolvedValue(undefined) };
    const service = new InvoiceRemindersService(prisma as never, config as never, mail as never);
    return { service, transaction, mail };
  }

  it('claims, emails and logs a due reminder', async () => {
    const { service, transaction, mail } = setup(1);
    await expect(service.runOnce(at('2026-12-17T10:00:00Z'))).resolves.toBe(1);
    expect(transaction.invoice.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ status: { in: [InvoiceStatus.SENT, InvoiceStatus.VIEWED, InvoiceStatus.OVERDUE] } }),
    }));
    expect(mail.sendEmail).toHaveBeenCalledWith(expect.objectContaining({
      to: 'ann@example.com',
      subject: expect.stringContaining('Friendly reminder'),
    }));
    expect(transaction.invoiceActivityLog.create).toHaveBeenCalled();
  });

  it('sends nothing when the invoice was paid or already reminded meanwhile', async () => {
    const { service, mail } = setup(0);
    await expect(service.runOnce(at('2026-12-17T10:00:00Z'))).resolves.toBe(0);
    expect(mail.sendEmail).not.toHaveBeenCalled();
  });
});

describe('nextReminderAt', () => {
  const day = 24 * 60 * 60 * 1000;
  const due = new Date('2026-12-20T00:00:00Z');
  const sentAt = new Date('2026-12-01T00:00:00Z');

  it('schedules the friendly reminder 3 days before the due date', () => {
    const next = nextReminderAt({ dueAt: due, sentAt, lastReminderAt: null }, new Date('2026-12-10T00:00:00Z'));
    expect(next.kind).toBe('upcoming');
    expect(next.at.toISOString()).toBe('2026-12-17T00:00:00.000Z');
  });

  it('schedules the first overdue reminder the day after the due date', () => {
    const next = nextReminderAt(
      { dueAt: due, sentAt, lastReminderAt: new Date('2026-12-17T01:00:00Z') },
      new Date('2026-12-18T00:00:00Z'),
    );
    expect(next.kind).toBe('overdue');
    expect(next.at.toISOString()).toBe('2026-12-21T00:00:00.000Z');
  });

  it('repeats every 3 days while overdue', () => {
    const last = new Date('2026-12-21T01:00:00Z');
    const next = nextReminderAt({ dueAt: due, sentAt, lastReminderAt: last }, new Date('2026-12-22T00:00:00Z'));
    expect(next.at.getTime()).toBeGreaterThan(last.getTime() + 2 * day);
    expect(next.at.getTime()).toBeLessThanOrEqual(last.getTime() + 3 * day);
  });
});
