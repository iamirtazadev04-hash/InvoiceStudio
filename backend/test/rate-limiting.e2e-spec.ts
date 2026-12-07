import { CanActivate, ExecutionContext, INestApplication } from '@nestjs/common';
import { APP_GUARD, Reflector } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../src/app-setup';
import { IS_PUBLIC_KEY } from '../src/common/constants/auth.constants';
import { AppThrottlerGuard } from '../src/common/guards/app-throttler.guard';
import { PermissionsGuard } from '../src/common/guards/permissions.guard';
import { AppConfig } from '../src/config/configuration';
import { AuthController } from '../src/modules/auth/controllers/auth.controller';
import { AuthService } from '../src/modules/auth/services/auth.service';
import { InvoicesController } from '../src/modules/invoices/invoices.controller';
import { InvoicesService } from '../src/modules/invoices/invoices.service';
import { PublicInvoicesController } from '../src/modules/invoices/public-invoices.controller';

const INVOICE_ID = '11111111-1111-4111-8111-111111111111';
const PUBLIC_TOKEN = 'public-invoice-token-rate-limit-test';

describe('Advanced Security — All 5 Rate-Limited Endpoints', () => {
  let app: INestApplication;
  let nowSpy: jest.SpyInstance<number, []>;
  let currentTime = 1_700_100_000_000;

  const mockAuthService = {
    login: jest.fn().mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
      expiresIn: 900,
      user: { id: 'user-1', email: 'user@example.com', fullName: 'Test User' },
    }),
    requestPasswordReset: jest.fn().mockResolvedValue({
      message: 'If an account exists for that email, a password reset link will be sent shortly.',
    }),
    refresh: jest.fn().mockResolvedValue({
      accessToken: 'new-access-token',
      refreshToken: 'new-refresh-token',
      expiresIn: 900,
      user: { id: 'user-1', email: 'user@example.com', fullName: 'Test User' },
    }),
  };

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

    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot([
          {
            ttl: 60_000,
            limit: 120,
          },
        ]),
      ],
      controllers: [AuthController, InvoicesController, PublicInvoicesController],
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        { provide: InvoicesService, useValue: mockInvoicesService },
        {
          provide: AppConfig,
          useValue: {
            environment: 'production',
            isProduction: true,
            corsOrigins: ['http://localhost:3000'],
            refreshCookieName: 'invoice_studio_refresh',
            refreshTokenTtlDays: 7,
          },
        },
        { provide: APP_GUARD, useClass: AppThrottlerGuard },
        {
          provide: APP_GUARD,
          inject: [Reflector],
          useFactory: (reflector: Reflector): CanActivate => ({
            canActivate: (context: ExecutionContext) => {
              const isPublic = reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
                context.getHandler(),
                context.getClass(),
              ]);
              if (isPublic) return true;
              const req = context.switchToHttp().getRequest();
              if (req.headers.authorization !== 'Bearer valid-test-token') {
                return false;
              }
              req.user = {
                userId: 'user-1',
                sessionId: 'session-1',
                organizationId: 'org-1',
                roleCode: 'OWNER',
                permissions: ['invoices:read', 'invoices:write'],
              };
              return true;
            },
          }),
        },
        { provide: APP_GUARD, useClass: PermissionsGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    nowSpy.mockRestore();
    if (app) {
      await app.close();
    }
  });

  it('enforces 5/60s on POST /api/v1/auth/login', async () => {
    for (let i = 0; i < 5; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .set('X-Forwarded-For', '198.51.100.1')
        .send({ email: 'user@example.com', password: 'StrongPassword!123' });
      expect(res.status).toBe(200);
    }

    const blocked = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.1')
      .send({ email: 'user@example.com', password: 'StrongPassword!123' });
    expect(blocked.status).toBe(429);
    expect(mockAuthService.login).toHaveBeenCalledTimes(5);
  });

  it('enforces 3/60s on POST /api/v1/auth/forgot-password and keeps /auth/login independent', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .set('X-Forwarded-For', '198.51.100.2')
        .send({ email: 'user@example.com' });
      expect(res.status).toBe(200);
    }

    const blockedForgot = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .set('X-Forwarded-For', '198.51.100.2')
      .send({ email: 'user@example.com' });
    expect(blockedForgot.status).toBe(429);

    // Exhausting /auth/forgot-password must not block /auth/login for the same IP
    const loginAllowed = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .set('X-Forwarded-For', '198.51.100.2')
      .send({ email: 'user@example.com', password: 'StrongPassword!123' });
    expect(loginAllowed.status).toBe(200);
  });

  it('enforces 10/60s on POST /api/v1/auth/refresh', async () => {
    const csrf = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'http://localhost:3000');
    expect(csrf.status).toBe(200);
    const csrfCookie = (Array.isArray(csrf.headers['set-cookie'])
      ? csrf.headers['set-cookie']
      : [csrf.headers['set-cookie'] ?? ''])
      .find((cookie) => cookie.startsWith('invoice_studio_csrf='))
      ?.split(';')[0];
    expect(csrfCookie).toBeTruthy();

    for (let i = 0; i < 10; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Origin', 'http://localhost:3000')
        .set('X-Forwarded-For', '198.51.100.3')
        .set('Cookie', ['invoice_studio_refresh=valid-cookie', csrfCookie!])
        .set('X-CSRF-Token', csrf.body.csrfToken);
      expect(res.status).toBe(200);
    }

    const blocked = await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .set('Origin', 'http://localhost:3000')
      .set('X-Forwarded-For', '198.51.100.3')
      .set('Cookie', ['invoice_studio_refresh=valid-cookie', csrfCookie!])
      .set('X-CSRF-Token', csrf.body.csrfToken);
    expect(blocked.status).toBe(429);
  });

  it('prevents bypassing limits via spoofed proxy/client headers', async () => {
    for (let i = 0; i < 3; i++) {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/forgot-password')
        .set('X-Forwarded-For', `10.9.9.${i}, 198.51.100.4`)
        .set('X-Real-IP', `10.8.8.${i}`)
        .set('X-Client-IP', `10.7.7.${i}`)
        .send({ email: 'user@example.com' });
      expect(res.status).toBe(200);
    }

    const blocked = await request(app.getHttpServer())
      .post('/api/v1/auth/forgot-password')
      .set('X-Forwarded-For', '10.9.9.99, 198.51.100.4')
      .set('X-Real-IP', '10.8.8.99')
      .set('X-Client-IP', '10.7.7.99')
      .send({ email: 'user@example.com' });
    expect(blocked.status).toBe(429);
  });

  it('enforces auth + 10/60s on POST /api/v1/invoices/:id/forward and 30/60s on GET /api/v1/public/invoices/:token', async () => {
    const unauthForward = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${INVOICE_ID}/forward`)
      .set('X-Forwarded-For', '198.51.100.99')
      .send({ to: 'client@example.com' });
    expect(unauthForward.status).toBe(403);

    for (let i = 0; i < 10; i++) {
      const res = await request(app.getHttpServer())
        .post(`/api/v1/invoices/${INVOICE_ID}/forward`)
        .set('Authorization', 'Bearer valid-test-token')
        .set('X-Forwarded-For', '198.51.100.5')
        .send({ to: 'client@example.com' });
      expect(res.status).toBe(201);
    }

    const blockedForward = await request(app.getHttpServer())
      .post(`/api/v1/invoices/${INVOICE_ID}/forward`)
      .set('Authorization', 'Bearer valid-test-token')
      .set('X-Forwarded-For', '198.51.100.5')
      .send({ to: 'client@example.com' });
    expect(blockedForward.status).toBe(429);

    // Public endpoint remains accessible independently for the same IP
    for (let i = 0; i < 30; i++) {
      const res = await request(app.getHttpServer())
        .get(`/api/v1/public/invoices/${PUBLIC_TOKEN}`)
        .set('X-Forwarded-For', '198.51.100.5');
      expect(res.status).toBe(200);
    }

    const blockedPublic = await request(app.getHttpServer())
      .get(`/api/v1/public/invoices/${PUBLIC_TOKEN}`)
      .set('X-Forwarded-For', '198.51.100.5');
    expect(blockedPublic.status).toBe(429);
  });
});
