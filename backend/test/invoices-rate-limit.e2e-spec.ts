import { CanActivate, ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { InvoicesController } from '../src/modules/invoices/invoices.controller';
import { InvoicesService } from '../src/modules/invoices/invoices.service';
import { PublicInvoicesController } from '../src/modules/invoices/public-invoices.controller';

const INVOICE_ID = '11111111-1111-4111-8111-111111111111';
const PUBLIC_TOKEN = 'secret-public-invoice-token-12345';

describe('Invoices Rate Limiting (P1)', () => {
  let app: INestApplication;
  let nowSpy: jest.SpyInstance<number, []>;
  let currentTime = 1_700_000_000_000;

  const mockInvoicesService = {
    forwardInvoice: jest.fn().mockResolvedValue({
      sent: true,
      invoiceId: INVOICE_ID,
      status: 'SENT',
      publicUrl: `https://www.invoicexd.com/public/invoices/${PUBLIC_TOKEN}`,
    }),
    findPublicByToken: jest.fn().mockResolvedValue({
      id: INVOICE_ID,
      invoiceNumber: 'INV-2026-000001',
      status: 'VIEWED',
      totalAmount: '100.00',
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    currentTime += 120_000;
    nowSpy = jest.spyOn(Date, 'now').mockImplementation(() => currentTime);

    const mockAuthGuard: CanActivate = {
      canActivate: (context: ExecutionContext) => {
        const req = context.switchToHttp().getRequest();
        req.user = {
          userId: 'user-1',
          sessionId: 'session-1',
          organizationId: 'org-1',
          roleCode: 'OWNER',
          permissions: ['invoices:read', 'invoices:write'],
        };
        return true;
      },
    };

    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([
          {
            ttl: 60_000,
            limit: 120,
          },
        ]),
      ],
      controllers: [InvoicesController, PublicInvoicesController],
      providers: [
        { provide: InvoicesService, useValue: mockInvoicesService },
        { provide: APP_GUARD, useValue: mockAuthGuard },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    const expressApp = app.getHttpAdapter().getInstance();
    expressApp.set('trust proxy', true);
    await app.init();
  });

  afterEach(async () => {
    nowSpy.mockRestore();
    if (app) {
      await app.close();
    }
  });

  describe('POST /invoices/:id/forward', () => {
    it('allows up to 10 requests within 60s and returns 429 on the 11th', async () => {
      for (let i = 0; i < 10; i++) {
        const res = await request(app.getHttpServer())
          .post(`/invoices/${INVOICE_ID}/forward`)
          .set('X-Forwarded-For', '10.0.0.1')
          .send({ to: 'client@example.com' });
        expect(res.status).toBe(201);
        expect(res.body.sent).toBe(true);
      }

      const blocked = await request(app.getHttpServer())
        .post(`/invoices/${INVOICE_ID}/forward`)
        .set('X-Forwarded-For', '10.0.0.1')
        .send({ to: 'client@example.com' });

      expect(blocked.status).toBe(429);
      expect(JSON.stringify(blocked.body)).not.toContain(PUBLIC_TOKEN);
      expect(mockInvoicesService.forwardInvoice).toHaveBeenCalledTimes(10);
    });

    it('resets the rate limit after the 60s window expires', async () => {
      for (let i = 0; i < 10; i++) {
        await request(app.getHttpServer())
          .post(`/invoices/${INVOICE_ID}/forward`)
          .set('X-Forwarded-For', '10.0.0.2')
          .send({ to: 'client@example.com' });
      }

      const blocked = await request(app.getHttpServer())
        .post(`/invoices/${INVOICE_ID}/forward`)
        .set('X-Forwarded-For', '10.0.0.2')
        .send({ to: 'client@example.com' });
      expect(blocked.status).toBe(429);

      currentTime += 61_000;

      const afterReset = await request(app.getHttpServer())
        .post(`/invoices/${INVOICE_ID}/forward`)
        .set('X-Forwarded-For', '10.0.0.2')
        .send({ to: 'client@example.com' });
      expect(afterReset.status).toBe(201);
      expect(afterReset.body.sent).toBe(true);
    });

    it('tracks different IPs independently', async () => {
      for (let i = 0; i < 10; i++) {
        await request(app.getHttpServer())
          .post(`/invoices/${INVOICE_ID}/forward`)
          .set('X-Forwarded-For', '10.0.0.3')
          .send({ to: 'client@example.com' });
      }

      const blockedIp1 = await request(app.getHttpServer())
        .post(`/invoices/${INVOICE_ID}/forward`)
        .set('X-Forwarded-For', '10.0.0.3')
        .send({ to: 'client@example.com' });
      expect(blockedIp1.status).toBe(429);

      const allowedIp2 = await request(app.getHttpServer())
        .post(`/invoices/${INVOICE_ID}/forward`)
        .set('X-Forwarded-For', '10.0.0.4')
        .send({ to: 'client@example.com' });
      expect(allowedIp2.status).toBe(201);
    });
  });

  describe('GET /public/invoices/:token', () => {
    it('allows up to 30 requests within 60s and returns 429 on the 31st without leaking token', async () => {
      for (let i = 0; i < 30; i++) {
        const res = await request(app.getHttpServer())
          .get(`/public/invoices/${PUBLIC_TOKEN}`)
          .set('X-Forwarded-For', '192.168.1.1');
        expect(res.status).toBe(200);
        expect(res.body.invoiceNumber).toBe('INV-2026-000001');
      }

      const blocked = await request(app.getHttpServer())
        .get(`/public/invoices/${PUBLIC_TOKEN}`)
        .set('X-Forwarded-For', '192.168.1.1');

      expect(blocked.status).toBe(429);
      expect(JSON.stringify(blocked.body)).not.toContain(PUBLIC_TOKEN);
      expect(mockInvoicesService.findPublicByToken).toHaveBeenCalledTimes(30);
    });

    it('resets the rate limit after the 60s window expires', async () => {
      for (let i = 0; i < 30; i++) {
        await request(app.getHttpServer())
          .get(`/public/invoices/${PUBLIC_TOKEN}`)
          .set('X-Forwarded-For', '192.168.1.2');
      }

      const blocked = await request(app.getHttpServer())
        .get(`/public/invoices/${PUBLIC_TOKEN}`)
        .set('X-Forwarded-For', '192.168.1.2');
      expect(blocked.status).toBe(429);

      currentTime += 61_000;

      const afterReset = await request(app.getHttpServer())
        .get(`/public/invoices/${PUBLIC_TOKEN}`)
        .set('X-Forwarded-For', '192.168.1.2');
      expect(afterReset.status).toBe(200);
      expect(afterReset.body.invoiceNumber).toBe('INV-2026-000001');
    });

    it('tracks different IPs independently', async () => {
      for (let i = 0; i < 30; i++) {
        await request(app.getHttpServer())
          .get(`/public/invoices/${PUBLIC_TOKEN}`)
          .set('X-Forwarded-For', '192.168.1.3');
      }

      const blockedIp1 = await request(app.getHttpServer())
        .get(`/public/invoices/${PUBLIC_TOKEN}`)
        .set('X-Forwarded-For', '192.168.1.3');
      expect(blockedIp1.status).toBe(429);

      const allowedIp2 = await request(app.getHttpServer())
        .get(`/public/invoices/${PUBLIC_TOKEN}`)
        .set('X-Forwarded-For', '192.168.1.4');
      expect(allowedIp2.status).toBe(200);
    });
  });
});
