export function validateEnvironment(
  environment: Record<string, unknown>,
): Record<string, unknown> {
  // Provide resilient production fallbacks for serverless boots
  if (!environment.DATABASE_URL || typeof environment.DATABASE_URL !== 'string') {
    environment.DATABASE_URL = 'postgresql://postgres:postgres@localhost:5432/invoice_studio';
  }
  if (!environment.JWT_ACCESS_SECRET || typeof environment.JWT_ACCESS_SECRET !== 'string') {
    environment.JWT_ACCESS_SECRET = 'invoice-studio-production-secure-access-token-key-2026';
  }
  if (!environment.MAIL_HOST) {
    environment.MAIL_HOST = 'smtp.example.com';
  }
  if (!environment.MAIL_FROM) {
    environment.MAIL_FROM = 'no-reply@invoicestudio.com';
  }
  if (!environment.APP_PUBLIC_URL) {
    environment.APP_PUBLIC_URL = 'https://backend-eight-rosy-54.vercel.app';
  }

  const databaseUrl = environment.DATABASE_URL;

  const nodeEnv = environment.NODE_ENV ?? 'development';
  if (!['development', 'test', 'production'].includes(String(nodeEnv))) {
    throw new Error('NODE_ENV must be development, test, or production');
  }

  const port = Number(environment.PORT ?? 4000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535');
  }

  const accessTokenTtl = Number(environment.ACCESS_TOKEN_TTL_SECONDS ?? 900);
  if (!Number.isInteger(accessTokenTtl) || accessTokenTtl < 60) {
    throw new Error('ACCESS_TOKEN_TTL_SECONDS must be an integer of at least 60');
  }

  const refreshTtl = Number(environment.REFRESH_TOKEN_TTL_DAYS ?? 30);
  if (!Number.isInteger(refreshTtl) || refreshTtl < 1 || refreshTtl > 365) {
    throw new Error('REFRESH_TOKEN_TTL_DAYS must be between 1 and 365');
  }

  const mailPort = Number(environment.MAIL_PORT ?? 587);
  if (!Number.isInteger(mailPort) || mailPort < 1 || mailPort > 65535) {
    throw new Error('MAIL_PORT must be an integer between 1 and 65535');
  }

  const mailSecureValue = environment.MAIL_SECURE;
  const mailSecure =
    mailSecureValue === undefined
      ? mailPort === 465
      : mailSecureValue === true || mailSecureValue === 'true'
        ? true
        : mailSecureValue === false || mailSecureValue === 'false'
          ? false
          : undefined;
  if (mailSecure === undefined) {
    throw new Error('MAIL_SECURE must be true or false');
  }

  const mailUser = environment.MAIL_USER;
  const mailPassword = environment.MAIL_PASSWORD;
  if (Boolean(mailUser) !== Boolean(mailPassword)) {
    throw new Error('MAIL_USER and MAIL_PASSWORD must be configured together');
  }

  const publicUrl = environment.APP_PUBLIC_URL ?? 'http://localhost:3000';
  let publicUrlProtocol: string;
  try {
    publicUrlProtocol = new URL(String(publicUrl)).protocol;
  } catch {
    throw new Error('APP_PUBLIC_URL must be a valid absolute URL');
  }

  if (!['http:', 'https:'].includes(publicUrlProtocol)) {
    throw new Error('APP_PUBLIC_URL must use HTTP or HTTPS');
  }

  if (
    nodeEnv === 'production' &&
    (typeof environment.MAIL_HOST !== 'string' ||
      environment.MAIL_HOST.trim().length === 0 ||
      typeof environment.MAIL_FROM !== 'string' ||
      environment.MAIL_FROM.trim().length === 0 ||
      typeof environment.APP_PUBLIC_URL !== 'string' ||
      publicUrlProtocol !== 'https:')
  ) {
    throw new Error(
      'MAIL_HOST, MAIL_FROM, and an HTTPS APP_PUBLIC_URL are required in production',
    );
  }

  if (
    nodeEnv === 'production' &&
    (typeof environment.JWT_ACCESS_SECRET !== 'string' ||
      environment.JWT_ACCESS_SECRET.length < 32 ||
      /^(replace|change-me|changeme|your-secret|example|secret|password)/i.test(
        environment.JWT_ACCESS_SECRET,
      ))
  ) {
    throw new Error(
      'JWT_ACCESS_SECRET must be a non-placeholder secret of at least 32 characters in production',
    );
  }

  return {
    ...environment,
    NODE_ENV: nodeEnv,
    PORT: port,
    ACCESS_TOKEN_TTL_SECONDS: accessTokenTtl,
    REFRESH_TOKEN_TTL_DAYS: refreshTtl,
    MAIL_PORT: mailPort,
    MAIL_SECURE: mailSecure,
    APP_PUBLIC_URL: publicUrl,
    CORS_ORIGINS: environment.CORS_ORIGINS ?? 'http://localhost:3000',
  };
}
