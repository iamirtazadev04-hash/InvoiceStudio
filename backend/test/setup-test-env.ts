const TEST_DATABASE_MARKER = /(?:^|[-_])(test|testing|e2e)(?:[-_]|$)/i;
const LOCAL_DATABASE_HOSTS = new Set([
  'localhost',
  '127.0.0.1',
  '::1',
  '[::1]',
]);

function requireTestDatabaseUrl(): string {
  const databaseUrl = process.env.E2E_DATABASE_URL?.trim();
  if (!databaseUrl) {
    throw new Error('E2E_DATABASE_URL is required; no database URL fallback is allowed.');
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(databaseUrl);
  } catch {
    throw new Error('E2E_DATABASE_URL must be a valid PostgreSQL URL.');
  }

  let databaseName: string;
  try {
    databaseName = decodeURIComponent(parsedUrl.pathname.replace(/^\/+/, ''));
  } catch {
    throw new Error('E2E_DATABASE_URL must include a valid test database name.');
  }

  if (
    !['postgres:', 'postgresql:'].includes(parsedUrl.protocol) ||
    !LOCAL_DATABASE_HOSTS.has(parsedUrl.hostname.toLowerCase()) ||
    !TEST_DATABASE_MARKER.test(databaseName) ||
    parsedUrl.hash ||
    !databaseName
  ) {
    throw new Error(
      'E2E_DATABASE_URL must target a local PostgreSQL database with "test", "testing", or "e2e" in its name.',
    );
  }

  const existingDatabaseUrl = process.env.DATABASE_URL?.trim();
  if (existingDatabaseUrl) {
    let existingDatabaseName: string;
    try {
      const existingParsedUrl = new URL(existingDatabaseUrl);
      if (!['postgres:', 'postgresql:'].includes(existingParsedUrl.protocol)) {
        throw new Error();
      }
      existingDatabaseName = decodeURIComponent(
        existingParsedUrl.pathname.replace(/^\/+/, ''),
      );
    } catch {
      throw new Error('DATABASE_URL must be valid to compare database names.');
    }

    if (!existingDatabaseName) {
      throw new Error('DATABASE_URL must include a database name to compare.');
    }

    if (existingDatabaseName === databaseName) {
      throw new Error('DATABASE_URL and E2E_DATABASE_URL must use different database names.');
    }
  }

  return databaseUrl;
}

if (process.env.NODE_ENV?.trim().toLowerCase() === 'production') {
  throw new Error('E2E tests cannot run with NODE_ENV=production.');
}

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET =
  'invoice-studio-e2e-only-access-secret-not-for-production-use';
process.env.PUBLIC_INVOICE_TOKEN_SECRET =
  'invoice-studio-e2e-only-public-invoice-token-secret';
process.env.SMTP_ENCRYPTION_KEY = '0'.repeat(64);
process.env.FIREBASE_PROJECT_ID = 'invoicestudio-b9ca9';
process.env.CORS_ORIGINS = 'http://localhost:3000';
process.env.TRUSTED_PROXIES = 'loopback';
process.env.ENABLE_SWAGGER = 'false';
process.env.MAIL_HOST = '';
process.env.MAIL_FROM = '';
process.env.MAIL_USER = '';
process.env.MAIL_PASSWORD = '';
process.env.DATABASE_URL = requireTestDatabaseUrl();
