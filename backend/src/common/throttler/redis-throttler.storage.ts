import { Logger, ServiceUnavailableException } from '@nestjs/common';
import type { ThrottlerStorage } from '@nestjs/throttler';
import type { ThrottlerStorageRecord } from '@nestjs/throttler/dist/throttler-storage-record.interface';

export interface RedisEvalClient {
  eval(
    script: string,
    numberOfKeys: number,
    ...args: Array<string | number>
  ): Promise<unknown>;
  quit?(): Promise<unknown>;
}

const INCREMENT_SCRIPT = `
local hitKey = KEYS[1]
local blockKey = KEYS[2]
local ttl = tonumber(ARGV[1])
local limit = tonumber(ARGV[2])
local blockDuration = tonumber(ARGV[3])

if blockDuration > 0 then
  local blockTtl = redis.call('PTTL', blockKey)
  if blockTtl and blockTtl > 0 then
    local hits = tonumber(redis.call('GET', hitKey) or '0')
    local hitTtl = redis.call('PTTL', hitKey)
    if hitTtl < 0 then hitTtl = 0 end
    return {hits, hitTtl, 1, blockTtl}
  end
end

local hits = tonumber(redis.call('GET', hitKey) or '0')

if blockDuration > 0 and hits > limit then
  redis.call('DEL', hitKey)
  hits = 0
end

if blockDuration <= 0 and hits >= limit then
  local hitTtl = redis.call('PTTL', hitKey)
  if hitTtl < 0 then hitTtl = 0 end
  return {hits + 1, hitTtl, 1, hitTtl}
end

hits = redis.call('INCR', hitKey)
local hitTtl = redis.call('PTTL', hitKey)
if hitTtl < 0 then
  redis.call('PEXPIRE', hitKey, ttl)
  hitTtl = ttl
end

if blockDuration > 0 and hits > limit then
  redis.call('SET', blockKey, '1', 'PX', blockDuration)
  return {hits, hitTtl, 1, blockDuration}
end

return {hits, hitTtl, 0, 0}
`;

const FAILURE_LOG_INTERVAL_MS = 60_000;

export class RedisThrottlerStorage implements ThrottlerStorage {
  private readonly logger = new Logger(RedisThrottlerStorage.name);
  private lastFailureLoggedAt = 0;
  private readonly localRecords = new Map<string, LocalThrottleRecord>();

  constructor(
    private readonly client: RedisEvalClient,
    private readonly options: { failClosed: boolean; timeoutMs?: number; namespace?: string },
  ) {}

  async increment(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): Promise<ThrottlerStorageRecord> {
    const namespace = this.options.namespace ?? 'default';
    const hitKey = `throttle:${namespace}:hits:${throttlerName}:${key}`;
    const blockKey = `throttle:${namespace}:block:${throttlerName}:${key}`;

    try {
      const raw = await this.withTimeout(
        this.client.eval(
          INCREMENT_SCRIPT,
          2,
          hitKey,
          blockKey,
          ttl,
          limit,
          Math.max(0, blockDuration),
        ),
      );
      if (!Array.isArray(raw) || raw.length !== 4) {
        throw new Error('Redis throttler script returned an invalid response');
      }

      const values = raw.map(Number);
      if (values.some((value) => !Number.isSafeInteger(value) || value < 0) ||
        (values[2] !== 0 && values[2] !== 1)) {
        throw new Error('Redis throttler script returned invalid counters');
      }

      const totalHits = values[0]!;
      const hitTtl = values[1]!;
      const blocked = values[2]!;
      const blockTtl = values[3]!;
      const isBlocked = blocked === 1;

      return {
        totalHits,
        timeToExpire: Math.max(0, Math.ceil(hitTtl / 1000)),
        isBlocked,
        timeToBlockExpire: isBlocked
          ? Math.max(0, Math.ceil(blockTtl / 1000))
          : 0,
      };
    } catch (error) {
      this.logFailure(error);
      if (this.options.failClosed) {
        throw new ServiceUnavailableException('Rate limiting is temporarily unavailable');
      }
      return this.incrementLocally(key, ttl, limit, blockDuration, throttlerName);
    }
  }

  async onModuleDestroy(): Promise<void> {
    try {
      await this.client.quit?.();
    } catch {
      // Ignore shutdown failures; the connection is already unusable.
    }
  }

  private logFailure(error: unknown): void {
    const now = Date.now();
    if (now - this.lastFailureLoggedAt < FAILURE_LOG_INTERVAL_MS) {
      return;
    }
    this.lastFailureLoggedAt = now;
    this.logger.warn('Redis throttler storage unavailable; using the configured failure policy');
  }

  private async withTimeout<T>(operation: Promise<T>): Promise<T> {
    const timeoutMs = this.options.timeoutMs ?? 1_500;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        operation,
        new Promise<T>((_, reject) => {
          timer = setTimeout(() => reject(new Error('Redis throttler operation timed out')), timeoutMs);
        }),
      ]);
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  private incrementLocally(
    key: string,
    ttl: number,
    limit: number,
    blockDuration: number,
    throttlerName: string,
  ): ThrottlerStorageRecord {
    const now = Date.now();
    const recordKey = `${this.options.namespace ?? 'default'}:${throttlerName}:${key}`;
    let record = this.localRecords.get(recordKey);
    if (!record || record.expiresAt <= now) {
      record = { hits: 0, expiresAt: now + ttl, blockedUntil: 0 };
    }
    if (record.blockedUntil > now) {
      return {
        totalHits: record.hits,
        timeToExpire: Math.max(0, Math.ceil((record.expiresAt - now) / 1000)),
        isBlocked: true,
        timeToBlockExpire: Math.max(0, Math.ceil((record.blockedUntil - now) / 1000)),
      };
    }

    record.hits += 1;
    if (record.hits > limit && blockDuration > 0) record.blockedUntil = now + blockDuration;
    if (this.localRecords.size >= 10_000 && !this.localRecords.has(recordKey)) {
      const oldestKey = this.localRecords.keys().next().value;
      if (oldestKey) this.localRecords.delete(oldestKey);
    }
    this.localRecords.set(recordKey, record);
    return {
      totalHits: record.hits,
      timeToExpire: Math.max(0, Math.ceil((record.expiresAt - now) / 1000)),
      isBlocked: record.hits > limit,
      timeToBlockExpire: record.blockedUntil > now
        ? Math.max(0, Math.ceil((record.blockedUntil - now) / 1000))
        : 0,
    };
  }
}

interface LocalThrottleRecord {
  hits: number;
  expiresAt: number;
  blockedUntil: number;
}
