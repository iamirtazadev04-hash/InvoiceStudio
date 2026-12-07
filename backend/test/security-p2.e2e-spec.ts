import { Body, Controller, Get, INestApplication, Logger, Post, Req } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import type { NextFunction, Request, Response } from 'express';
import request from 'supertest';
import { configureApp } from '../src/app-setup';
import { RequirePermissions } from '../src/common/decorators/permissions.decorator';
import { PermissionsGuard } from '../src/common/guards/permissions.guard';
import { AppConfig } from '../src/config/configuration';

@Controller('test-hardening')
class TestHardeningController {
  @Get('ok')
  @RequirePermissions()
  ok(@Req() req: Request) {
    return { ok: true, ip: req.ip };
  }

  @Post('echo')
  @RequirePermissions()
  echo(@Body() body: Record<string, unknown>) {
    return { received: Boolean(body) };
  }

  @Get('fail')
  @RequirePermissions()
  fail() {
    throw new Error('Crash with Bearer secret.jwt.token');
  }

  @Get('restricted')
  @RequirePermissions('invoices:write')
  restricted() {
    return { ok: true };
  }
}

describe('P2 Security Hardening (Body Limits, Correlation ID, Redaction)', () => {
  let app: INestApplication;
  let logSpy: jest.SpyInstance;
  let errorSpy: jest.SpyInstance;

  beforeAll(async () => {
    logSpy = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => {});
    errorSpy = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => {});
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => {});

    const moduleRef = await Test.createTestingModule({
      controllers: [TestHardeningController],
      providers: [
        { provide: APP_GUARD, useClass: PermissionsGuard },
        {
          provide: AppConfig,
          useValue: {
            environment: 'production',
            isProduction: true,
            corsOrigins: ['http://localhost:3000'],
            trustedProxies: ['loopback'],
            enableSwagger: false,
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    app.use((req: Request & { user?: { permissions: string[] } }, _res: Response, next: NextFunction) => {
      req.user = { permissions: ['invoices:read'] };
      next();
    });
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    jest.restoreAllMocks();
    if (app) {
      await app.close();
    }
  });

  it('generates a UUID correlation ID when missing and preserves valid client IDs', async () => {
    const res1 = await request(app.getHttpServer()).get('/api/v1/test-hardening/ok');
    expect(res1.status).toBe(200);
    expect(res1.headers['cache-control']).toBe('no-store, private');
    expect(res1.headers['x-correlation-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );

    const validId = 'client-trace-12345678';
    const res2 = await request(app.getHttpServer())
      .get('/api/v1/test-hardening/ok')
      .set('X-Correlation-Id', validId);
    expect(res2.status).toBe(200);
    expect(res2.headers['x-correlation-id']).toBe(validId);
  });

  it('rejects invalid client correlation IDs and replaces with a generated UUID', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/test-hardening/ok')
      .set('X-Correlation-Id', 'bad id <script>');
    expect(res.status).toBe(200);
    expect(res.headers['x-correlation-id']).not.toBe('bad id <script>');
    expect(res.headers['x-correlation-id']).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    );
  });

  it('accepts JSON, rejects oversized JSON, and does not parse form-encoded bodies', async () => {
    const small = await request(app.getHttpServer())
      .post('/api/v1/test-hardening/echo')
      .send({ note: 'hello' });
    expect(small.status).toBe(201);

    const oversizedJson = { data: 'x'.repeat(1_200_000) };
    const largeJson = await request(app.getHttpServer())
      .post('/api/v1/test-hardening/echo')
      .send(oversizedJson);
    expect(largeJson.status).toBe(413);
    expect(largeJson.headers['x-correlation-id']).toBeTruthy();
    expect(largeJson.body.statusCode).toBe(413);

    const form = await request(app.getHttpServer())
      .post('/api/v1/test-hardening/echo')
      .set('Content-Type', 'application/x-www-form-urlencoded')
      .send('note=hello');
    expect(form.status).toBe(201);
    expect(form.body.received).toBe(false);
  });

  it('includes correlationId in error responses and redacts Bearer tokens in logs', async () => {
    const cid = 'err-trace-98765432';
    const res = await request(app.getHttpServer())
      .get('/api/v1/test-hardening/fail')
      .set('X-Correlation-Id', cid);

    expect(res.status).toBe(500);
    expect(res.headers['x-correlation-id']).toBe(cid);
    expect(res.body.correlationId).toBe(cid);
    expect(JSON.stringify(res.body)).not.toContain('secret.jwt.token');

    const errorCalls = errorSpy.mock.calls.map((c) => JSON.stringify(c)).join('\n');
    expect(errorCalls).toContain(cid);
    expect(errorCalls).not.toContain('secret.jwt.token');
    expect(logSpy).toHaveBeenCalled();
  });

  it('returns 403 when an authenticated user lacks the required permission', async () => {
    const res = await request(app.getHttpServer()).get('/api/v1/test-hardening/restricted');
    expect(res.status).toBe(403);
  });

  it('resolves client IP from X-Forwarded-For via trust proxy for rate limiting behind Nginx', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/v1/test-hardening/ok')
      .set('X-Forwarded-For', '203.0.113.42');
    expect(res.status).toBe(200);
    expect(res.body.ip).toBe('203.0.113.42');
  });

  it('does not expose Swagger when it is not explicitly enabled', async () => {
    const res = await request(app.getHttpServer()).get('/api/docs');
    expect(res.status).toBe(404);
  });
});
