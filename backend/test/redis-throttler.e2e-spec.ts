import { Controller, Get, INestApplication } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { Test } from '@nestjs/testing';
import { ThrottlerModule } from '@nestjs/throttler';
import request from 'supertest';
import { configureApp } from '../src/app-setup';
import { AppThrottlerGuard } from '../src/common/guards/app-throttler.guard';
import {
  RedisThrottlerStorage,
  type RedisEvalClient,
} from '../src/common/throttler/redis-throttler.storage';
import { AppConfig } from '../src/config/configuration';

@Controller('redis-throttler-probe')
class RedisThrottlerProbeController {
  @Get()
  get() {
    return { ok: true };
  }
}

describe('Redis throttler HTTP failure policy', () => {
  let app: INestApplication;
  const evalMock = jest.fn();

  beforeEach(async () => {
    evalMock.mockReset().mockResolvedValue([1, 60_000, 0, 0]);
    const storage = new RedisThrottlerStorage(
      { eval: evalMock } as unknown as RedisEvalClient,
      { failClosed: true, timeoutMs: 15 },
    );
    const moduleRef = await Test.createTestingModule({
      imports: [
        ThrottlerModule.forRoot({
          throttlers: [{ ttl: 60_000, limit: 120 }],
          storage,
        }),
      ],
      controllers: [RedisThrottlerProbeController],
      providers: [
        { provide: AppConfig, useValue: { environment: 'production', isProduction: true, corsOrigins: [] } },
        { provide: APP_GUARD, useClass: AppThrottlerGuard },
      ],
    }).compile();

    app = moduleRef.createNestApplication({ bodyParser: false });
    configureApp(app);
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('allows a request when Redis returns a valid counter', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/redis-throttler-probe');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ ok: true });
  });

  it('returns a generic 503 on Redis outage without exposing internals', async () => {
    evalMock.mockRejectedValueOnce(new Error('redis://private-user:secret@redis.internal'));
    const response = await request(app.getHttpServer()).get('/api/v1/redis-throttler-probe');
    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Rate limiting is temporarily unavailable');
    expect(JSON.stringify(response.body)).not.toContain('redis.internal');
  });

  it('returns 503 on timeout and recovers on the next successful Redis command', async () => {
    evalMock
      .mockImplementationOnce(() => new Promise(() => undefined))
      .mockResolvedValueOnce([1, 60_000, 0, 0]);

    const timedOut = await request(app.getHttpServer()).get('/api/v1/redis-throttler-probe');
    expect(timedOut.status).toBe(503);

    const recovered = await request(app.getHttpServer()).get('/api/v1/redis-throttler-probe');
    expect(recovered.status).toBe(200);
  });

  it('returns 503 for invalid Redis storage responses', async () => {
    evalMock.mockResolvedValueOnce({ unexpected: true });
    const response = await request(app.getHttpServer()).get('/api/v1/redis-throttler-probe');
    expect(response.status).toBe(503);
    expect(response.body.message).toBe('Rate limiting is temporarily unavailable');
  });
});
