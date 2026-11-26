function requireEnv(environment: Record<string, unknown>, key: string): string {
  const value = typeof environment[key] === 'string' ? environment[key].trim() : '';
  if (!value) {
    throw new Error(`${key} is required`);
  }
  return value;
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
  const jwtRefreshSecret = requireEnv(environment, 'JWT_REFRESH_SECRET');
  const smtpEncryptionKey = requireEnv(environment, 'SMTP_ENCRYPTION_KEY');
  const firebaseProjectId = requireEnv(environment, 'FIREBASE_PROJECT_ID');
  const corsOrigins = requireEnv(environment, 'CORS_ORIGINS');

  if (jwtAccessSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters');
  }
  if (jwtRefreshSecret.length < 32) {
    throw new Error('JWT_REFRESH_SECRET must be at least 32 characters');
  }
  if (jwtAccessSecret === jwtRefreshSecret) {
    throw new Error('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different');
  }
  if (!isValid32ByteKey(smtpEncryptionKey)) {
    throw new Error('SMTP_ENCRYPTION_KEY must be a valid 32-byte key');
  }

  const nodeEnv = environment.NODE_ENV ?? 'development';
  const port = Number(environment.PORT ?? 4000);
  const accessTokenTtl = Number(environment.ACCESS_TOKEN_TTL_SECONDS ?? 900);
  const refreshTtl = Number(environment.REFRESH_TOKEN_TTL_DAYS ?? 30);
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
  }

  return {
    ...environment,
    DATABASE_URL: databaseUrl,
    NODE_ENV: nodeEnv,
    PORT: port,
    ACCESS_TOKEN_TTL_SECONDS: accessTokenTtl,
    REFRESH_TOKEN_TTL_DAYS: refreshTtl,
    REFRESH_COOKIE_NAME:
      environment.REFRESH_COOKIE_NAME ?? 'invoice_studio_refresh',
    JWT_ACCESS_SECRET: jwtAccessSecret,
    JWT_REFRESH_SECRET: jwtRefreshSecret,
    SMTP_ENCRYPTION_KEY: smtpEncryptionKey,
    FIREBASE_PROJECT_ID: firebaseProjectId,
    MAIL_HOST: environment.MAIL_HOST ?? 'smtp.gmail.com',
    MAIL_PORT: mailPort,
    MAIL_SECURE: mailSecure,
    MAIL_FROM: environment.MAIL_FROM ?? 'Invoice XD <no-reply@gmail.com>',
    APP_PUBLIC_URL: publicUrl ?? 'http://localhost:3000',
    CORS_ORIGINS: corsOrigins,
  };
}
