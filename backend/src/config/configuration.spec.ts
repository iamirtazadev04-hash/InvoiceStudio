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
        MAIL_HOST: 'smtp.example.com',
        MAIL_FROM: 'Invoice XD <noreply@example.com>',
        APP_PUBLIC_URL: 'http://invoicestudio.example',
        JWT_ACCESS_SECRET: 's'.repeat(48),
      }),
    ).toThrow('an HTTPS APP_PUBLIC_URL');
  });
});
