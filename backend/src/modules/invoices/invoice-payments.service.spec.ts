import { createHmac } from 'node:crypto';
import { BadRequestException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InvoiceStatus, Prisma } from '@prisma/client';
import { InvoicePaymentsService } from './invoice-payments.service';
import { createPublicInvoiceToken } from './public-invoice-token';
import { buildSafepayCheckoutUrl, verifySafepayWebhook, webhookReportsPaid, webhookTracker } from './safepay';

const TOKEN_SECRET = 'p'.repeat(32);
const WEBHOOK_SECRET = 'webhook-secret';
const ORG = '11111111-1111-4111-8111-111111111111';
const INVOICE = '22222222-2222-4222-8222-222222222222';

function sign(data: unknown) {
  return createHmac('sha512', WEBHOOK_SECRET).update(JSON.stringify(data)).digest('hex');
}

function setup(invoice: Record<string, unknown> | null = {}) {
  const tx = {
    invoice: {
      findUnique: jest.fn().mockResolvedValue(
        invoice && {
          id: INVOICE,
          organizationId: ORG,
          publicLinkVersion: 0,
          status: InvoiceStatus.SENT,
          currency: 'PKR',
          balanceDue: new Prisma.Decimal('1500.50'),
          ...invoice,
        },
      ),
      findFirst: jest.fn().mockResolvedValue({ id: INVOICE, status: InvoiceStatus.SENT, paidAt: null, depositPaid: new Prisma.Decimal(0) }),
      update: jest.fn().mockResolvedValue({}),
    },
    safepayPayment: { update: jest.fn().mockResolvedValue({}) },
    invoiceActivityLog: { create: jest.fn().mockResolvedValue({}) },
  };
  const prisma = {
    withPublicInvoice: jest.fn((_id: string, cb: (t: typeof tx) => unknown) => cb(tx)),
    withOrganization: jest.fn((_org: string, _user: unknown, cb: (t: typeof tx) => unknown) => cb(tx)),
    safepayPayment: {
      create: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn().mockResolvedValue({
        tracker: 'track_1',
        invoiceId: INVOICE,
        organizationId: ORG,
        amount: new Prisma.Decimal('1500.50'),
        currency: 'PKR',
        status: 'PENDING',
      }),
    },
  };
  const config = {
    safepayPublicKey: 'sec_test',
    safepaySecretKey: 'private-secret',
    safepayWebhookSecret: WEBHOOK_SECRET,
    safepayEnvironment: 'sandbox' as const,
    publicInvoiceTokenSecret: TOKEN_SECRET,
    previousPublicInvoiceTokenSecret: undefined,
    appPublicUrl: 'https://invoicexd.example',
  };
  const service = new InvoicePaymentsService(
    prisma as never,
    config as never,
    { createInvoicePaid: jest.fn() } as never,
  );
  return { service, prisma, tx, config };
}

describe('safepay helpers', () => {
  it('builds the SDK-style hosted checkout URL', () => {
    const url = new URL(
      buildSafepayCheckoutUrl({ environment: 'sandbox', tracker: 'trk', tbt: 'tbt1', orderId: 'o1', redirectUrl: 'https://a/ok', cancelUrl: 'https://a/no' }),
    );
    expect(url.origin + url.pathname).toBe('https://sandbox.api.getsafepay.com/checkout/pay');
    expect(url.searchParams.get('beacon')).toBe('trk');
    expect(url.searchParams.get('tbt')).toBe('tbt1');
    expect(url.searchParams.get('env')).toBe('sandbox');
    expect(url.searchParams.get('order_id')).toBe('o1');
  });

  it('accepts only a matching HMAC-SHA512 signature', () => {
    const data = { tracker: 'trk', state: 'TRACKER_ENDED' };
    const body = { type: 'payment.succeeded', data };
    expect(verifySafepayWebhook(body, sign(data), WEBHOOK_SECRET)).toBe(true);
    expect(verifySafepayWebhook(body, sign(body), WEBHOOK_SECRET)).toBe(true);
    expect(verifySafepayWebhook({ ...body, data: { ...data, state: 'X' } }, sign(data), WEBHOOK_SECRET)).toBe(false);
    expect(verifySafepayWebhook(body, 'nothex', WEBHOOK_SECRET)).toBe(false);
    expect(verifySafepayWebhook(body, sign(data), '')).toBe(false);
  });

  it('reads tracker and paid state from the webhook body', () => {
    expect(webhookTracker({ data: { tracker: { token: 'a' } } })).toBe('a');
    expect(webhookTracker({ data: { tracker: 'b' } })).toBe('b');
    expect(webhookReportsPaid({ type: 'payment.succeeded', data: { state: 'TRACKER_ENDED' } })).toBe(true);
    expect(webhookReportsPaid({ type: 'payment.failed', data: { state: 'TRACKER_ENDED' } })).toBe(false);
    expect(webhookReportsPaid({ type: 'payment.succeeded', data: { state: 'TRACKER_STARTED' } })).toBe(false);
  });
});

describe('InvoicePaymentsService.createCheckout', () => {
  const realFetch = global.fetch;
  afterEach(() => {
    global.fetch = realFetch;
  });

  it('creates a tracker for the balance due and records it', async () => {
    const { service, prisma } = setup();
    const fetchMock = jest
      .fn()
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: { tracker: { token: 'track_1' } } }) })
      .mockResolvedValueOnce({ ok: true, status: 200, json: async () => ({ data: 'tbt-token' }) });
    global.fetch = fetchMock as never;
    const token = createPublicInvoiceToken(INVOICE, TOKEN_SECRET, 3600);

    const { checkoutUrl } = await service.createCheckout(token);

    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(fetchMock.mock.calls[0][0]).toBe('https://sandbox.api.getsafepay.com/order/payments/v3/');
    expect(fetchMock.mock.calls[0][1].headers['X-SFPY-MERCHANT-SECRET']).toBe('private-secret');
    expect(body).toMatchObject({ merchant_api_key: 'sec_test', currency: 'PKR', amount: 150050, metadata: { order_id: INVOICE } });
    expect(JSON.stringify(body)).not.toContain('private-secret');
    expect(fetchMock.mock.calls[1][0]).toBe('https://sandbox.api.getsafepay.com/client/passport/v1/token');
    expect(prisma.safepayPayment.create).toHaveBeenCalledWith({
      data: expect.objectContaining({ tracker: 'track_1', invoiceId: INVOICE, organizationId: ORG, currency: 'PKR' }),
    });
    expect(new URL(checkoutUrl).searchParams.get('beacon')).toBe('track_1');
    expect(new URL(checkoutUrl).searchParams.get('tbt')).toBe('tbt-token');
  });

  it('rejects a bad token and an already paid invoice', async () => {
    await expect(setup().service.createCheckout('bad')).rejects.toBeInstanceOf(NotFoundException);
    const token = createPublicInvoiceToken(INVOICE, TOKEN_SECRET, 3600);
    await expect(setup({ status: InvoiceStatus.PAID }).service.createCheckout(token)).rejects.toBeInstanceOf(BadRequestException);
    await expect(setup({ status: InvoiceStatus.DRAFT }).service.createCheckout(token)).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe('InvoicePaymentsService.handleWebhook', () => {
  const data = { tracker: 'track_1', state: 'TRACKER_ENDED', metadata: { order_id: INVOICE } };

  it('marks the invoice paid inside its organization context', async () => {
    const { service, prisma, tx } = setup();
    await service.handleWebhook({ type: 'payment.succeeded', data }, sign(data));
    expect(prisma.withOrganization).toHaveBeenCalledWith(ORG, undefined, expect.any(Function));
    expect(tx.invoice.update).toHaveBeenCalledWith({
      where: { id: INVOICE, organizationId: ORG },
      data: expect.objectContaining({ status: InvoiceStatus.PAID, balanceDue: new Prisma.Decimal(0) }),
    });
    expect(tx.invoiceActivityLog.create).toHaveBeenCalled();
  });

  it('rejects an unsigned or forged webhook', async () => {
    const { service, tx } = setup();
    await expect(service.handleWebhook({ type: 'payment.succeeded', data }, 'f'.repeat(128))).rejects.toBeInstanceOf(UnauthorizedException);
    expect(tx.invoice.update).not.toHaveBeenCalled();
  });

  it('ignores a webhook whose order id is not the invoice the tracker was issued for', async () => {
    const { service, tx } = setup();
    const other = { ...data, metadata: { order_id: '33333333-3333-4333-8333-333333333333' } };
    await service.handleWebhook({ type: 'payment.succeeded', data: other }, sign(other));
    expect(tx.invoice.update).not.toHaveBeenCalled();
  });

  it('ignores unknown trackers and repeated deliveries', async () => {
    const { service, prisma, tx } = setup();
    prisma.safepayPayment.findUnique.mockResolvedValueOnce(null);
    await service.handleWebhook({ type: 'payment.succeeded', data }, sign(data));
    prisma.safepayPayment.findUnique.mockResolvedValueOnce({ status: 'PAID' } as never);
    await service.handleWebhook({ type: 'payment.succeeded', data }, sign(data));
    expect(tx.invoice.update).not.toHaveBeenCalled();
  });
});
