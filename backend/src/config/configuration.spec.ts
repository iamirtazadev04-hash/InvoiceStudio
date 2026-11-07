import { validateEnvironment } from './environment.validation';

describe('validateEnvironment configuration', () => {
  const developmentEnvironment = {
    DATABASE_URL: 'postgresql://localhost/invoice_studio',
    NODE_ENV: 'development',
    CORS_ORIGINS: 'http://localhost:3000',
    APP_PUBLIC_URL: 'http://localhost:3000',
    JWT_ACCESS_SECRET: 'development-test-secret-at-least-32-characters',
  };

  it('requires the database URL and access-token signing secret', () => {
    expect(() =>
      validateEnvironment({ ...developmentEnvironment, DATABASE_URL: undefined }),
    ).toThrow('DATABASE_URL is required');
    expect(() =>
      validateEnvironment({ ...developmentEnvironment, JWT_ACCESS_SECRET: undefined }),
    ).toThrow('JWT_ACCESS_SECRET is required');
    expect(() =>
      validateEnvironment({ ...developmentEnvironment, JWT_ACCESS_SECRET: 'too-short' }),
    ).toThrow('JWT_ACCESS_SECRET must be at least 32 characters');
  });

  it('requires and validates explicit CORS origins', () => {
    expect(() =>
      validateEnvironment({ ...developmentEnvironment, CORS_ORIGINS: undefined }),
    ).toThrow('CORS_ORIGINS is required');
    expect(() =>
      validateEnvironment({ ...developmentEnvironment, CORS_ORIGINS: '*' }),
    ).toThrow('CORS_ORIGINS contains an invalid origin');
    expect(
      validateEnvironment({
        ...developmentEnvironment,
        CORS_ORIGINS: 'http://localhost:3000,https://app.example.com',
      }).CORS_ORIGINS,
    ).toBe('http://localhost:3000,https://app.example.com');
    expect(() =>
      validateEnvironment({
        ...developmentEnvironment,
        NODE_ENV: 'production',
        CORS_ORIGINS: 'http://app.example.com',
      }),
    ).toThrow('Production CORS_ORIGINS must use HTTPS');
  });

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
        CORS_ORIGINS: 'https://app.example.com',
        MAIL_HOST: 'smtp.example.com',
        MAIL_FROM: 'Invoice Studio <noreply@example.com>',
        MAIL_USER: 'mailer@example.com',
        MAIL_PASSWORD: 'smtp-test-password',
        APP_PUBLIC_URL: 'http://invoicestudio.example',
      }),
    ).toThrow('an HTTPS APP_PUBLIC_URL');

    expect(() =>
      validateEnvironment({
        ...developmentEnvironment,
        NODE_ENV: 'production',
        CORS_ORIGINS: 'https://app.example.com',
        APP_PUBLIC_URL: 'https://app.example.com',
      }),
    ).toThrow('Production requires MAIL_HOST, MAIL_FROM, MAIL_USER, and MAIL_PASSWORD');
  });
});
