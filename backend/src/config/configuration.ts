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
    return this.config.getOrThrow<string>('CORS_ORIGINS').split(',');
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
    return this.config.get<number>('REFRESH_TOKEN_TTL_DAYS', 30);
  }

  get refreshCookieName(): string {
    return this.config.get<string>('REFRESH_COOKIE_NAME', 'invoice_studio_refresh');
  }

  get appPublicUrl(): string {
    return this.config.getOrThrow<string>('APP_PUBLIC_URL');
  }

  get mailHost(): string {
    return this.config.get<string>('MAIL_HOST', '');
  }

  get mailPort(): number {
    return Number(this.config.get('MAIL_PORT') ?? 587);
  }

  get mailSecure(): boolean {
    const raw = this.config.get('MAIL_SECURE');
    if (raw !== undefined) {
      return String(raw).toLowerCase() === 'true';
    }
    return false;
  }

  get mailUser(): string {
    return this.config.get<string>('MAIL_USER', '');
  }

  get mailPassword(): string {
    return this.config.get<string>('MAIL_PASSWORD', '');
  }

  get mailFrom(): string {
    return this.config.get<string>('MAIL_FROM', '');
  }

  get firebaseProjectId(): string {
    return this.config.get<string>('FIREBASE_PROJECT_ID', 'invoicestudio-decb1');
  }

  get isProduction(): boolean {
    return this.environment === 'production';
  }
}

export { validateEnvironment } from './environment.validation';
