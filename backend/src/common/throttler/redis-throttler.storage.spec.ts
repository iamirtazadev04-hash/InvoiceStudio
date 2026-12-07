jest.mock('@nestjs/common', () => ({
  Logger: class {
    warn() {
      return undefined;
    }
  },
  ServiceUnavailableException: class extends Error {
    readonly status = 503;
  },
}));

import { Logger } from '@nestjs/common';
import {
  RedisThrottlerStorage,
  type RedisEvalClient,
} from './redis-throttler.storage';

function makeClient(evalImpl: jest.Mock) {
  const quit = jest.fn().mockResolvedValue('OK');
  const client = {
    eval: evalImpl,
    quit,
  } as unknown as RedisEvalClient;
  return { client, quit };
}

describe('RedisThrottlerStorage', () => {
  beforeEach(() => {
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('increments namespaced hit and block keys and converts TTLs to seconds', async () => {
    const evalMock = jest.fn().mockResolvedValue([1, 60_000, 0, 0]);
    const { client } = makeClient(evalMock);
    const storage = new RedisThrottlerStorage(client, { failClosed: true });

    await expect(
      storage.increment('user:user-1:127.0.0.1', 60_000, 5, 60_000, 'default'),
    ).resolves.toEqual({
      totalHits: 1,
      timeToExpire: 60,
      isBlocked: false,
      timeToBlockExpire: 0,
    });

    expect(evalMock).toHaveBeenCalledWith(
      expect.any(String),
      2,
      'throttle:default:hits:default:user:user-1:127.0.0.1',
      'throttle:default:block:default:user:user-1:127.0.0.1',
      60_000,
      5,
      60_000,
    );
  });

  it('reports block duration when the limit is exceeded', async () => {
    const evalMock = jest.fn().mockResolvedValue([6, 45_500, 1, 30_000]);
    const { client } = makeClient(evalMock);
    const storage = new RedisThrottlerStorage(client, { failClosed: true });

    await expect(
      storage.increment('key', 60_000, 5, 60_000, 'auth'),
    ).resolves.toEqual({
      totalHits: 6,
      timeToExpire: 46,
      isBlocked: true,
      timeToBlockExpire: 30,
    });
  });

  it('fails closed with a generic 503 when Redis is unavailable in production', async () => {
    const evalMock = jest
      .fn()
      .mockRejectedValue(new Error('connect ECONNREFUSED redis://user:password@internal'));
    const { client } = makeClient(evalMock);
    const storage = new RedisThrottlerStorage(client, { failClosed: true });

    await expect(storage.increment('key', 60_000, 5, 60_000, 'default'))
      .rejects.toMatchObject({ status: 503, message: 'Rate limiting is temporarily unavailable' });
  });

  it('fails closed when Redis returns an unexpected payload', async () => {
    const evalMock = jest.fn().mockResolvedValue('unexpected');
    const { client } = makeClient(evalMock);
    const storage = new RedisThrottlerStorage(client, { failClosed: true });

    await expect(storage.increment('key', 60_000, 5, 60_000, 'default'))
      .rejects.toMatchObject({ status: 503 });
  });

  it('fails closed when Redis returns malformed counter values', async () => {
    const evalMock = jest.fn().mockResolvedValue([Number.NaN, -1, 0, 0]);
    const { client } = makeClient(evalMock);
    const storage = new RedisThrottlerStorage(client, { failClosed: true });

    await expect(storage.increment('key', 60_000, 5, 60_000, 'default'))
      .rejects.toMatchObject({ status: 503 });
  });

  it('uses bounded in-memory limits during Redis outages outside production', async () => {
    const evalMock = jest.fn().mockRejectedValue(new Error('unavailable'));
    const { client } = makeClient(evalMock);
    const storage = new RedisThrottlerStorage(client, { failClosed: false });

    await expect(storage.increment('key', 60_000, 1, 0, 'default'))
      .resolves.toMatchObject({ totalHits: 1, isBlocked: false });
    await expect(storage.increment('key', 60_000, 1, 0, 'default'))
      .resolves.toMatchObject({ totalHits: 2, isBlocked: true });
  });

  it('returns 503 on Redis command timeout and accepts requests after recovery', async () => {
    const evalMock = jest.fn()
      .mockImplementationOnce(() => new Promise(() => undefined))
      .mockResolvedValueOnce([1, 60_000, 0, 0]);
    const { client } = makeClient(evalMock);
    const storage = new RedisThrottlerStorage(client, { failClosed: true, timeoutMs: 10 });

    await expect(storage.increment('key', 60_000, 5, 60_000, 'default'))
      .rejects.toMatchObject({ status: 503 });
    await expect(storage.increment('key', 60_000, 5, 60_000, 'default'))
      .resolves.toMatchObject({ totalHits: 1, isBlocked: false });
  });

  it('quits the Redis client on module destroy', async () => {
    const { client, quit } = makeClient(jest.fn());
    const storage = new RedisThrottlerStorage(client, { failClosed: true });

    await storage.onModuleDestroy();

    expect(quit).toHaveBeenCalledTimes(1);
  });
});
