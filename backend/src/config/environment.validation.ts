import { isIP } from 'node:net';

const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
const ALLOWED_SSL_MODES = new Set(['verify-full', 'verify-ca', 'require']);
const TRUSTED_PROXY_NAMES = new Set(['loopback', 'linklocal', 'uniquelocal']);

function parseBoundedInt(
  rawValue: unknown,
  key: string,
  min: number,
  max: number,
  fallback: number,
): number {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return fallback;
  }
  const parsed = Number(rawValue);
  if (!Number.isInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${key} must be an integer between ${min} and ${max}`);
  }
  return parsed;
}

function parseOptionalBooleanFlag(
  rawValue: unknown,
  key: string,
): boolean | undefined {
  if (rawValue === undefined || rawValue === null || String(rawValue).trim() === '') {
    return undefined;
  }
  if (rawValue === true || String(rawValue).trim().toLowerCase() === 'true') {
    return true;
  }
  if (rawValue === false || String(rawValue).trim().toLowerCase() === 'false') {
    return false;
  }
  throw new Error(`${key} must be true or false`);
}

function parseTrustedProxies(rawValue: unknown): string[] {
  const raw = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!raw) return [];

  const configuredProxies = raw.split(',').map((proxy) => proxy.trim());
  const proxies: string[] = [];
  for (const configuredProxy of configuredProxies) {
    const proxy = configuredProxy.toLowerCase();
    if (TRUSTED_PROXY_NAMES.has(proxy)) {
      proxies.push(proxy);
      continue;
    }
    const [address, prefix, ...extra] = proxy.split('/');
    const addressType = isIP(address ?? '');
    if (extra.length > 0 || addressType === 0) {
      throw new Error('TRUSTED_PROXIES must be a comma-separated list of IPs/CIDRs or known proxy ranges');
    }
    if (prefix !== undefined) {
      const maxPrefix = addressType === 4 ? 32 : 128;
      const parsedPrefix = Number(prefix);
      if (
        !/^\d+$/.test(prefix) ||
        !Number.isInteger(parsedPrefix) ||
        parsedPrefix < 1 ||
        parsedPrefix > maxPrefix
      ) {
        throw new Error('TRUSTED_PROXIES contains an invalid or overly broad CIDR prefix');
      }
    }
    proxies.push(configuredProxy);
  }
  return [...new Set(proxies)];
}

function validateAndConfigureDatabaseUrl(
  rawUrl: string,
  nodeEnv: unknown,
  environment: Record<string, unknown>,
): {
  databaseUrl: string;
  dbSslRequired: boolean;
  dbConnectionLimit: number;
  dbPoolTimeout: number;
  dbConnectTimeout: number;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
  }

  const dbName = parsed.pathname.replace(/^\/+/, '');
  if (
    !['postgres:', 'postgresql:'].includes(parsed.protocol) ||
    !parsed.hostname ||
    !dbName
  ) {
    throw new Error(
      'DATABASE_URL must use postgres/postgresql protocol with a host and database name',
    );
  }

  const isLoopback = LOOPBACK_HOSTS.has(parsed.hostname.toLowerCase());
  const explicitSsl = parseOptionalBooleanFlag(
    environment.DB_SSL_REQUIRED,
    'DB_SSL_REQUIRED',
  );

  if (!isLoopback && explicitSsl === false) {
    throw new Error(
      'DB_SSL_REQUIRED cannot be false for a remote PostgreSQL host',
    );
  }

  const isProduction = nodeEnv === 'production';
  const sslRequired =
    explicitSsl !== undefined
      ? explicitSsl
      : isProduction;

  if (sslRequired) {
    const sslMode = parsed.searchParams.get('sslmode')?.trim().toLowerCase();
    if (!sslMode || !ALLOWED_SSL_MODES.has(sslMode)) {
      throw new Error(
        isProduction && isLoopback
          ? 'Production local PostgreSQL requires sslmode=verify-full/verify-ca/require or explicit DB_SSL_REQUIRED=false for trusted loopback access'
          : 'DATABASE_URL must specify sslmode=verify-full (preferred with trusted CA), verify-ca, or require',
      );
    }
  }

  const dbConnectionLimit = parseBoundedInt(
    environment.DB_CONNECTION_LIMIT ?? parsed.searchParams.get('connection_limit'),
    'DB_CONNECTION_LIMIT',
    1,
    50,
    5,
  );
  const dbPoolTimeout = parseBoundedInt(
    environment.DB_POOL_TIMEOUT ?? parsed.searchParams.get('pool_timeout'),
    'DB_POOL_TIMEOUT',
    1,
    60,
    10,
  );
  const dbConnectTimeout = parseBoundedInt(
    environment.DB_CONNECT_TIMEOUT ?? parsed.searchParams.get('connect_timeout'),
    'DB_CONNECT_TIMEOUT',
    1,
    30,
    5,
  );

  if (!parsed.searchParams.has('connection_limit')) {
    parsed.searchParams.set('connection_limit', String(dbConnectionLimit));
  }
  if (!parsed.searchParams.has('pool_timeout')) {
    parsed.searchParams.set('pool_timeout', String(dbPoolTimeout));
  }
  if (!parsed.searchParams.has('connect_timeout')) {
    parsed.searchParams.set('connect_timeout', String(dbConnectTimeout));
  }

  return {
    databaseUrl: parsed.toString(),
    dbSslRequired: sslRequired,
    dbConnectionLimit,
    dbPoolTimeout,
    dbConnectTimeout,
  };
}

function requireEnv(environment: Record<string, unknown>, key: string): string {
  const value = typeof environment[key] === 'string' ? environment[key].trim() : '';
  if (!value) {
    throw new Error(`${key} is required`);
  }
  return value;
}

function validateRedisUrl(
  environment: Record<string, unknown>,
  nodeEnv: unknown,
): string | undefined {
  const raw =
    typeof environment.REDIS_URL === 'string'
      ? environment.REDIS_URL.trim()
      : '';

  if (!raw) {
    if (nodeEnv === 'production') {
      throw new Error(
        'Production requires REDIS_URL for distributed rate limiting',
      );
    }
    return undefined;
  }

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error('REDIS_URL must be a valid redis:// or rediss:// URL');
  }

  if (
    !['redis:', 'rediss:'].includes(parsed.protocol) ||
    !parsed.hostname
  ) {
    throw new Error(
      'REDIS_URL must use redis/rediss protocol with a hostname',
    );
  }

  return raw;
}

function isValid32ByteKey(value: string): boolean {
  if (/^[0-9a-fA-F]{64}$/.test(value)) return true;
  if (/^[A-Za-z0-9+/]{43}=?$/.test(value) || /^[A-Za-z0-9+/]{44}$/.test(value)) {
    return Buffer.from(value, 'base64').length === 32;
  }
  return Buffer.byteLength(value, 'utf8') === 32;
}

export function validateEnvironment(
  environment: Record<string, unknown>,
): Record<string, unknown> {
  const databaseUrl = requireEnv(environment, 'DATABASE_URL');
  const jwtAccessSecret = requireEnv(environment, 'JWT_ACCESS_SECRET');
  const publicInvoiceTokenSecret = requireEnv(environment, 'PUBLIC_INVOICE_TOKEN_SECRET');
  const smtpEncryptionKey = requireEnv(environment, 'SMTP_ENCRYPTION_KEY');
  const firebaseProjectId = requireEnv(environment, 'FIREBASE_PROJECT_ID');
  const corsOrigins = requireEnv(environment, 'CORS_ORIGINS');

  if (jwtAccessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters');
  }
  if (publicInvoiceTokenSecret.length < 32) {
    throw new Error('PUBLIC_INVOICE_TOKEN_SECRET must be at least 32 characters');
  }
  if (publicInvoiceTokenSecret === jwtAccessSecret) {
    throw new Error('PUBLIC_INVOICE_TOKEN_SECRET and JWT_ACCESS_SECRET must be different');
  }
  const previousPublicInvoiceTokenSecret =
    typeof environment.PUBLIC_INVOICE_TOKEN_PREVIOUS_SECRET === 'string'
      ? environment.PUBLIC_INVOICE_TOKEN_PREVIOUS_SECRET.trim()
      : '';
  if (previousPublicInvoiceTokenSecret && previousPublicInvoiceTokenSecret.length < 32) {
    throw new Error('PUBLIC_INVOICE_TOKEN_PREVIOUS_SECRET must be at least 32 characters');
  }
  if (!isValid32ByteKey(smtpEncryptionKey)) {
    throw new Error('SMTP_ENCRYPTION_KEY must be a valid 32-byte key');
  }

  const nodeEnv = environment.NODE_ENV ?? 'development';
  const enableSwagger =
    parseOptionalBooleanFlag(environment.ENABLE_SWAGGER, 'ENABLE_SWAGGER') ??
    false;
  if (enableSwagger && nodeEnv === 'production') {
    throw new Error('ENABLE_SWAGGER cannot be true in production');
  }
  const trustedProxies = parseTrustedProxies(environment.TRUSTED_PROXIES);
  const dbConfig = validateAndConfigureDatabaseUrl(
    databaseUrl,
    nodeEnv,
    environment,
  );
  const port = Number(environment.PORT ?? 4000);
  const accessTokenTtl = parseBoundedInt(
    environment.ACCESS_TOKEN_TTL_SECONDS,
    'ACCESS_TOKEN_TTL_SECONDS',
    60,
    900,
    900,
  );
  if (accessTokenTtl !== 900) {
    throw new Error('ACCESS_TOKEN_TTL_SECONDS must be exactly 900 (15 minutes)');
  }
  const refreshTtl = parseBoundedInt(
    environment.REFRESH_TOKEN_TTL_DAYS,
    'REFRESH_TOKEN_TTL_DAYS',
    7,
    7,
    7,
  );
  const sessionAbsoluteTtl = parseBoundedInt(
    environment.SESSION_ABSOLUTE_TTL_DAYS,
    'SESSION_ABSOLUTE_TTL_DAYS',
    refreshTtl,
    90,
    30,
  );
  const rawSameSite =
    typeof environment.COOKIE_SAME_SITE === 'string' &&
    environment.COOKIE_SAME_SITE.trim() !== ''
      ? environment.COOKIE_SAME_SITE.trim().toLowerCase()
      : nodeEnv === 'production'
        ? 'none'
        : 'lax';
  if (!['strict', 'lax', 'none'].includes(rawSameSite)) {
    throw new Error('COOKIE_SAME_SITE must be strict, lax, or none');
  }
  if (rawSameSite === 'none' && nodeEnv !== 'production' && nodeEnv !== 'test') {
    throw new Error('COOKIE_SAME_SITE=none requires production HTTPS');
  }
  const publicInvoiceTokenTtl = parseBoundedInt(
    environment.PUBLIC_INVOICE_TOKEN_TTL_SECONDS,
    'PUBLIC_INVOICE_TOKEN_TTL_SECONDS',
    3600,
    31536000,
    2592000,
  );
  const mailPort = Number(environment.MAIL_PORT ?? 587);

  const mailSecureValue = environment.MAIL_SECURE;
  const mailSecure =
    mailSecureValue === undefined
      ? mailPort === 465
      : mailSecureValue === true || mailSecureValue === 'true'
        ? true
        : false;

  const mailUser = environment.MAIL_USER;
  const mailPassword = environment.MAIL_PASSWORD;
  if ((mailUser && !mailPassword) || (!mailUser && mailPassword)) {
    throw new Error('MAIL_USER and MAIL_PASSWORD must be configured together');
  }

  const publicUrl = environment.APP_PUBLIC_URL;
  if (nodeEnv === 'production') {
    if (!publicUrl || !String(publicUrl).startsWith('https://')) {
      throw new Error('Production requires an HTTPS APP_PUBLIC_URL');
    }

    const mailHost = String(environment.MAIL_HOST ?? '').trim();
    const mailFrom = String(environment.MAIL_FROM ?? '').trim();
    const hasMailAddress = /[^@<>\s]+@[^@<>\s]+\.[^@<>\s]+/.test(mailFrom);
    if (!mailHost) {
      throw new Error('Production requires MAIL_HOST for email verification and password reset');
    }
    if (!hasMailAddress) {
      throw new Error('Production requires a valid MAIL_FROM email address');
    }
    if (
      String(environment.MAIL_USER ?? '').trim() === '' ||
      String(environment.MAIL_PASSWORD ?? '').trim() === ''
    ) {
      throw new Error(
        'Production requires MAIL_USER and MAIL_PASSWORD for email verification and password reset',
      );
    }
  }

  const redisUrl = validateRedisUrl(environment, nodeEnv);

  return {
    ...environment,
    DATABASE_URL: dbConfig.databaseUrl,
    DB_SSL_REQUIRED: dbConfig.dbSslRequired,
    DB_CONNECTION_LIMIT: dbConfig.dbConnectionLimit,
    DB_POOL_TIMEOUT: dbConfig.dbPoolTimeout,
    DB_CONNECT_TIMEOUT: dbConfig.dbConnectTimeout,
    NODE_ENV: nodeEnv,
    ENABLE_SWAGGER: enableSwagger,
    TRUSTED_PROXIES: trustedProxies,
    PORT: port,
    ACCESS_TOKEN_TTL_SECONDS: accessTokenTtl,
    REFRESH_TOKEN_TTL_DAYS: refreshTtl,
    SESSION_ABSOLUTE_TTL_DAYS: sessionAbsoluteTtl,
    COOKIE_SAME_SITE: rawSameSite,
    PUBLIC_INVOICE_TOKEN_TTL_SECONDS: publicInvoiceTokenTtl,
    REFRESH_COOKIE_NAME:
      environment.REFRESH_COOKIE_NAME ?? 'invoice_studio_refresh',
    JWT_ACCESS_SECRET: jwtAccessSecret,
    PUBLIC_INVOICE_TOKEN_SECRET: publicInvoiceTokenSecret,
    SMTP_ENCRYPTION_KEY: smtpEncryptionKey,
    FIREBASE_PROJECT_ID: firebaseProjectId,
    MAIL_HOST: environment.MAIL_HOST ?? 'smtp.gmail.com',
    MAIL_PORT: mailPort,
    MAIL_SECURE: mailSecure,
    MAIL_FROM: environment.MAIL_FROM ?? 'InvoiceStudio <no-reply@example.com>',
    APP_PUBLIC_URL: publicUrl ?? 'http://localhost:3000',
    CORS_ORIGINS: corsOrigins,
    ...(redisUrl ? { REDIS_URL: redisUrl } : {}),
  };
}
