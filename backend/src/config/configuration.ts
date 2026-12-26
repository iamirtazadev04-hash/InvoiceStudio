import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type AppEnvironment = 'development' | 'test' | 'production';

function isLoopbackOrigin(origin: string): boolean {
  if (!URL.canParse(origin)) return false;
  const { hostname } = new URL(origin);
  return (
    hostname === 'localhost' ||
    hostname.endsWith('.localhost') ||
    hostname === '[::1]' ||
    hostname === '0.0.0.0' ||
    hostname.startsWith('127.')
  );
}

@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService) {}

  get environment(): AppEnvironment {
    return this.config.get<AppEnvironment>('NODE_ENV', 'development');
  }

  get enableSwagger(): boolean {
    return this.config.get<boolean>('ENABLE_SWAGGER', false);
  }

  get trustedProxies(): string[] | false {
    const proxies = this.config.get<string[]>('TRUSTED_PROXIES', []);
    return proxies.length ? proxies : false;
  }

  get port(): number {
    return this.config.get<number>('PORT', 4000);
  }

  /** Loopback origins are dropped in production, so a local page can never use the live API. */
  get corsOrigins(): string[] {
    const origins = this.config
      .get<string>('CORS_ORIGINS', 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
    return this.isProduction ? origins.filter((origin) => !isLoopbackOrigin(origin)) : origins;
  }

  /** Address the server listens on; unset means every interface, which containers need. */
  get bindHost(): string | undefined {
    return this.config.get<string>('BIND_HOST')?.trim() || undefined;
  }

  get accessTokenSecret(): string {
    const secret = this.config.get<string>('JWT_ACCESS_SECRET');
    if (typeof secret !== 'string' || secret.trim().length === 0) {
      throw new Error('JWT_ACCESS_SECRET is required');
    }
    return secret;
  }

  get publicInvoiceTokenSecret(): string {
    const secret = this.config.get<string>('PUBLIC_INVOICE_TOKEN_SECRET');
    if (typeof secret !== 'string' || secret.trim().length < 32) {
      throw new Error('PUBLIC_INVOICE_TOKEN_SECRET is required and must be at least 32 characters');
    }
    return secret;
  }

  get previousPublicInvoiceTokenSecret(): string | undefined {
    return this.config.get<string>('PUBLIC_INVOICE_TOKEN_PREVIOUS_SECRET')?.trim() || undefined;
  }

  get smtpEncryptionKey(): Buffer {
    const value = this.config.get<string>('SMTP_ENCRYPTION_KEY');
    if (!value) throw new Error('SMTP_ENCRYPTION_KEY is required');
    if (/^[0-9a-fA-F]{64}$/.test(value)) return Buffer.from(value, 'hex');
    const decoded = Buffer.from(value, 'base64');
    return decoded.length === 32 ? decoded : Buffer.from(value, 'utf8');
  }

  get accessTokenTtlSeconds(): number {
    return this.config.get<number>('ACCESS_TOKEN_TTL_SECONDS', 900);
  }

  get refreshTokenTtlDays(): number {
    return this.config.get<number>('REFRESH_TOKEN_TTL_DAYS', 7);
  }

  get sessionAbsoluteTtlDays(): number {
    return this.config.get<number>('SESSION_ABSOLUTE_TTL_DAYS', 30);
  }

  get refreshCookieName(): string {
    return this.config.get<string>('REFRESH_COOKIE_NAME', 'invoice_studio_refresh');
  }

  get cookieSameSite(): 'strict' | 'lax' | 'none' {
    const raw = this.config.get<string>('COOKIE_SAME_SITE')?.trim().toLowerCase();
    if (raw === 'strict' || raw === 'lax' || raw === 'none') {
      return raw;
    }
    return this.isProduction ? 'none' : 'lax';
  }

  get appPublicUrl(): string {
    return this.config.get<string>('APP_PUBLIC_URL', 'http://localhost:3000');
  }

  /** Safepay: "sandbox" (test mode, the default) or "production". */
  get safepayEnvironment(): 'sandbox' | 'production' {
    return this.config.get<string>('SAFEPAY_ENVIRONMENT')?.trim().toLowerCase() === 'production'
      ? 'production'
      : 'sandbox';
  }

  /** Public API key ("sec_..."), sent as merchant_api_key. */
  get safepayPublicKey(): string {
    return this.config.get<string>('SAFEPAY_PUBLIC_KEY')?.trim() ?? '';
  }

  /** Private API secret key; only ever sent in the X-SFPY-MERCHANT-SECRET header. */
  get safepaySecretKey(): string {
    return this.config.get<string>('SAFEPAY_SECRET_KEY')?.trim() ?? '';
  }

  get safepayWebhookSecret(): string {
    return this.config.get<string>('SAFEPAY_WEBHOOK_SECRET')?.trim() ?? '';
  }

  /** Off unless set to "true", so local and test servers never email real clients. */
  get invoiceRemindersEnabled(): boolean {
    return String(this.config.get('INVOICE_REMINDERS_ENABLED') ?? '').toLowerCase() === 'true';
  }

  get publicInvoiceTokenTtlSeconds(): number {
    return this.config.get<number>('PUBLIC_INVOICE_TOKEN_TTL_SECONDS', 2592000);
  }

  get mailHost(): string {
    return this.config.get<string>('MAIL_HOST', 'smtp.gmail.com');
  }

  get mailPort(): number {
    return Number(this.config.get('MAIL_PORT') ?? 587);
  }

  get mailSecure(): boolean {
    const raw = this.config.get('MAIL_SECURE');
    if (raw !== undefined) {
      return String(raw).toLowerCase() === 'true';
    }
    return this.mailPort === 465;
  }

  get mailUser(): string | undefined {
    const value = this.config.get<string>('MAIL_USER');
    return value?.trim() || undefined;
  }

  get mailPassword(): string | undefined {
    const value = this.config.get<string>('MAIL_PASSWORD');
    return value?.trim() || undefined;
  }

  get mailFrom(): string {
    return (
      this.config.get<string>('MAIL_FROM') ?? 'InvoiceStudio <no-reply@example.com>'
    );
  }

  get firebaseProjectId(): string {
    const value = this.config.get<string>('FIREBASE_PROJECT_ID');
    if (!value?.trim()) {
      throw new Error('FIREBASE_PROJECT_ID is required');
    }
    return value.trim();
  }

  get isProduction(): boolean {
    return this.environment === 'production';
  }

  get databaseUrl(): string {
    const value = this.config.get<string>('DATABASE_URL');
    if (typeof value !== 'string' || value.trim().length === 0) {
      throw new Error('DATABASE_URL is required');
    }
    return value.trim();
  }

  get redisUrl(): string | undefined {
    const value = this.config.get<string>('REDIS_URL');
    return typeof value === 'string' && value.trim().length > 0
      ? value.trim()
      : undefined;
  }

  /** Emails of platform owners who may open the super admin pages. */
  get superAdminEmails(): string[] {
    return (this.config.get<string>('SUPER_ADMIN_EMAILS') ?? '')
      .split(',')
      .map((email) => email.trim().toLowerCase())
      .filter(Boolean);
  }

  get dbSslRequired(): boolean {
    return Boolean(this.config.get<boolean>('DB_SSL_REQUIRED', this.isProduction));
  }

  get dbConnectionLimit(): number {
    return this.config.get<number>('DB_CONNECTION_LIMIT', 5);
  }

  get dbPoolTimeoutSeconds(): number {
    return this.config.get<number>('DB_POOL_TIMEOUT', 10);
  }

  get dbConnectTimeoutSeconds(): number {
    return this.config.get<number>('DB_CONNECT_TIMEOUT', 5);
  }
}

export { validateEnvironment } from './environment.validation';
