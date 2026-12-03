import { validateEnvironment } from './environment.validation';

describe('validateEnvironment SMTP settings', () => {
  const developmentEnvironment = {
    DATABASE_URL: 'postgresql://localhost/invoice_studio',
    NODE_ENV: 'development',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
    SMTP_ENCRYPTION_KEY: '0'.repeat(64),
    FIREBASE_PROJECT_ID: 'example-project-id',
    CORS_ORIGINS: 'http://localhost:3000',
  };

  it('parses the MAIL_SECURE environment value as a boolean', () => {
    expect(
      validateEnvironment({
        ...developmentEnvironment,
        MAIL_SECURE: 'false',
      }).MAIL_SECURE,
    ).toBe(false);
    expect(
      validateEnvironment({
        ...developmentEnvironment,
        MAIL_PORT: '465',
      }).MAIL_SECURE,
    ).toBe(true);
  });

  it('requires SMTP credentials to be supplied as a pair', () => {
    expect(() =>
      validateEnvironment({
        ...developmentEnvironment,
        MAIL_USER: 'mailer@example.com',
      }),
    ).toThrow('MAIL_USER and MAIL_PASSWORD must be configured together');
  });

  it('requires HTTPS email links and SMTP configuration in production', () => {
    expect(() =>
      validateEnvironment({
        ...developmentEnvironment,
        NODE_ENV: 'production',
        DB_SSL_REQUIRED: 'false',
        MAIL_HOST: 'smtp.example.com',
        MAIL_FROM: 'Invoice XD <noreply@example.com>',
        APP_PUBLIC_URL: 'http://invoicestudio.example',
        JWT_ACCESS_SECRET: 's'.repeat(48),
      }),
    ).toThrow('an HTTPS APP_PUBLIC_URL');
  });

  describe('Redis rate-limit configuration', () => {
    const secureDatabase =
      'postgresql://user:pass@rds.example.com:5432/invoicexd?sslmode=verify-full';
    const productionEnvironment = {
      ...developmentEnvironment,
      NODE_ENV: 'production',
      APP_PUBLIC_URL: 'https://www.invoicexd.com',
      MAIL_HOST: 'smtp.example.com',
      MAIL_FROM: 'Invoice XD <noreply@example.com>',
      MAIL_USER: 'mailer@example.com',
      MAIL_PASSWORD: 'secret',
      DATABASE_URL: secureDatabase,
    };

    it('requires REDIS_URL in production', () => {
      expect(
        validateEnvironment({
          ...productionEnvironment,
          REDIS_URL: 'redis://localhost:6379',
        }).REDIS_URL,
      ).toBe('redis://localhost:6379');

      expect(() =>
        validateEnvironment({ ...productionEnvironment, REDIS_URL: '' }),
      ).toThrow('Production requires REDIS_URL');

      expect(() =>
        validateEnvironment({
          ...productionEnvironment,
          REDIS_URL: 'https://redis.example.com',
        }),
      ).toThrow('redis/rediss protocol');
    });

    it('accepts TLS Redis URLs and leaves Redis optional outside production', () => {
      expect(
        validateEnvironment({
          ...productionEnvironment,
          REDIS_URL: 'rediss://default:secret@redis.example.com:6380',
        }).REDIS_URL,
      ).toBe('rediss://default:secret@redis.example.com:6380');

      expect(validateEnvironment(developmentEnvironment).REDIS_URL).toBeUndefined();
    });
  });

  describe('database security validation (P3)', () => {
    const productionBase = {
      ...developmentEnvironment,
      NODE_ENV: 'production',
      APP_PUBLIC_URL: 'https://www.invoicexd.com',
      MAIL_HOST: 'smtp.example.com',
      MAIL_FROM: 'Invoice XD <noreply@example.com>',
      MAIL_USER: 'mailer@example.com',
      MAIL_PASSWORD: 'secret',
      REDIS_URL: 'redis://localhost:6379',
    };

    it('requires SMTP delivery settings in production', () => {
      const secureDatabase =
        'postgresql://user:pass@rds.example.com:5432/invoicexd?sslmode=verify-full';
      expect(() =>
        validateEnvironment({
          ...productionBase,
          DATABASE_URL: secureDatabase,
          MAIL_HOST: '',
        }),
      ).toThrow('Production requires MAIL_HOST');
      expect(() =>
        validateEnvironment({
          ...productionBase,
          DATABASE_URL: secureDatabase,
          MAIL_FROM: 'not-an-email',
        }),
      ).toThrow('Production requires a valid MAIL_FROM email address');
      expect(() =>
        validateEnvironment({
          ...productionBase,
          DATABASE_URL: secureDatabase,
          MAIL_USER: '',
          MAIL_PASSWORD: '',
        }),
      ).toThrow('Production requires MAIL_USER and MAIL_PASSWORD');
    });

    it('rejects invalid DATABASE_URL without exposing credentials', () => {
      const secretPass = 'super-secret-db-password';
      let caughtError: Error | undefined;
      try {
        validateEnvironment({
          ...developmentEnvironment,
          DATABASE_URL: `mysql://admin:${secretPass}@db.example.com:3306/app`,
        });
      } catch (err) {
        caughtError = err as Error;
      }
      expect(caughtError).toBeDefined();
      expect(caughtError?.message).not.toContain(secretPass);
      expect(caughtError?.message).not.toContain('admin');
    });

    it('enforces SSL for remote production DB and prefers verify-full', () => {
      expect(() =>
        validateEnvironment({
          ...productionBase,
          DATABASE_URL: 'postgresql://user:pass@rds.example.com:5432/invoicexd',
        }),
      ).toThrow('sslmode=verify-full');

      expect(() =>
        validateEnvironment({
          ...productionBase,
          DATABASE_URL:
            'postgresql://user:pass@rds.example.com:5432/invoicexd?sslmode=disable',
        }),
      ).toThrow('sslmode=verify-full');

      expect(() =>
        validateEnvironment({
          ...productionBase,
          DATABASE_URL: 'postgresql://user:pass@rds.example.com:5432/invoicexd',
          DB_SSL_REQUIRED: 'false',
        }),
      ).toThrow('DB_SSL_REQUIRED cannot be false for a remote PostgreSQL host');

      const validated = validateEnvironment({
        ...productionBase,
        DATABASE_URL:
          'postgresql://user:pass@rds.example.com:5432/invoicexd?sslmode=verify-full',
      });
      expect(validated.DB_SSL_REQUIRED).toBe(true);
      expect(String(validated.DATABASE_URL)).toContain('sslmode=verify-full');
    });

    it('requires explicit DB_SSL_REQUIRED=false for non-SSL local loopback in production', () => {
      expect(() =>
        validateEnvironment({
          ...productionBase,
          DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/invoicexd',
        }),
      ).toThrow('DB_SSL_REQUIRED=false');

      const localExplicit = validateEnvironment({
        ...productionBase,
        DATABASE_URL: 'postgresql://user:pass@127.0.0.1:5432/invoicexd',
        DB_SSL_REQUIRED: 'false',
      });
      expect(localExplicit.DB_SSL_REQUIRED).toBe(false);

      expect(() =>
        validateEnvironment({
          ...developmentEnvironment,
          DATABASE_URL: 'postgresql://localhost/invoice_studio',
          DB_SSL_REQUIRED: 'true',
        }),
      ).toThrow('sslmode=verify-full');
    });

    it('applies safe pool/timeout defaults and rejects out-of-bounds values', () => {
      const result = validateEnvironment(developmentEnvironment);
      expect(result.DB_CONNECTION_LIMIT).toBe(5);
      expect(result.DB_POOL_TIMEOUT).toBe(10);
      expect(result.DB_CONNECT_TIMEOUT).toBe(5);
      expect(String(result.DATABASE_URL)).toContain('connection_limit=5');
      expect(String(result.DATABASE_URL)).toContain('pool_timeout=10');
      expect(String(result.DATABASE_URL)).toContain('connect_timeout=5');

      expect(() =>
        validateEnvironment({
          ...developmentEnvironment,
          DB_CONNECTION_LIMIT: '100',
        }),
      ).toThrow('DB_CONNECTION_LIMIT must be an integer between 1 and 50');

      expect(() =>
        validateEnvironment({
          ...developmentEnvironment,
          DB_POOL_TIMEOUT: '0',
        }),
      ).toThrow('DB_POOL_TIMEOUT must be an integer between 1 and 60');

      expect(() =>
        validateEnvironment({
          ...developmentEnvironment,
          DB_CONNECT_TIMEOUT: '31',
        }),
      ).toThrow('DB_CONNECT_TIMEOUT must be an integer between 1 and 30');
    });

    it('enforces an exact 15-minute access token lifetime', () => {
      const defaults = validateEnvironment(developmentEnvironment);
      expect(defaults.ACCESS_TOKEN_TTL_SECONDS).toBe(900);
      expect(defaults.REFRESH_TOKEN_TTL_DAYS).toBe(7);

      expect(() =>
        validateEnvironment({
          ...developmentEnvironment,
          REFRESH_TOKEN_TTL_DAYS: '30',
        }),
      ).toThrow('REFRESH_TOKEN_TTL_DAYS must be an integer between 7 and 7');

      expect(() =>
        validateEnvironment({
          ...developmentEnvironment,
          ACCESS_TOKEN_TTL_SECONDS: '901',
        }),
      ).toThrow('ACCESS_TOKEN_TTL_SECONDS must be an integer between 60 and 900');

      expect(() =>
        validateEnvironment({
          ...developmentEnvironment,
          ACCESS_TOKEN_TTL_SECONDS: '899',
        }),
      ).toThrow('ACCESS_TOKEN_TTL_SECONDS must be exactly 900 (15 minutes)');
    });
  });
});
