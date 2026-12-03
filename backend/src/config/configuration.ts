import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type AppEnvironment = 'development' | 'test' | 'production';

@Injectable()
export class AppConfig {
  constructor(private readonly config: ConfigService) {}

  get environment(): AppEnvironment {
    return this.config.get<AppEnvironment>('NODE_ENV', 'development');
  }

  get port(): number {
    return this.config.get<number>('PORT', 4000);
  }

  get corsOrigins(): string[] {
    return this.config
      .get<string>('CORS_ORIGINS', 'http://localhost:3000')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean);
  }

  get accessTokenSecret(): string {
    const secret = this.config.get<string>('JWT_ACCESS_SECRET');
    if (typeof secret !== 'string' || secret.trim().length === 0) {
      throw new Error('JWT_ACCESS_SECRET is required');
    }
    return secret;
  }

  get accessTokenTtlSeconds(): number {
    return this.config.get<number>('ACCESS_TOKEN_TTL_SECONDS', 900);
  }

  get refreshTokenTtlDays(): number {
    return this.config.get<number>('REFRESH_TOKEN_TTL_DAYS', 7);
  }

  get refreshCookieName(): string {
    return this.config.get<string>('REFRESH_COOKIE_NAME', 'invoice_studio_refresh');
  }

  get appPublicUrl(): string {
    return this.config.get<string>(
      'APP_PUBLIC_URL',
      'https://invoice-studio-lyart.vercel.app',
    );
  }

  get publicInvoiceTokenTtlSeconds(): number {
    return this.config.get<number>('PUBLIC_INVOICE_TOKEN_TTL_SECONDS', 2592000);
  }

  get mailHost(): string {
    return this.config.get<string>('MAIL_HOST', 'smtp.gmail.com');
  }

  get mailPort(): number {
    return Number(this.config.get('MAIL_PORT') ?? 465);
  }

  get mailSecure(): boolean {
    const raw = this.config.get('MAIL_SECURE');
    if (raw !== undefined) {
      return String(raw).toLowerCase() === 'true';
    }
    return true;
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
      this.config.get<string>('MAIL_FROM') ?? 'Invoice XD <no-reply@example.com>'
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
