function requiredString(environment: Record<string, unknown>, name: string): string {
  const value = environment[name];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`${name} is required`);
  }
  return value.trim();
}

function optionalString(environment: Record<string, unknown>, name: string): string {
  const value = environment[name];
  if (value === undefined || value === null || value === '') return '';
  if (typeof value !== 'string') throw new Error(`${name} must be a string`);
  return value.trim();
}

function parseOrigins(value: string, nodeEnv: string): string[] {
  const entries = value.split(',').map((origin) => origin.trim());
  if (entries.some((origin) => !origin)) {
    throw new Error('CORS_ORIGINS must be a comma-separated list of explicit origins');
  }

  const origins = entries.map((origin) => {
    let parsed: URL;
    try {
      parsed = new URL(origin);
    } catch {
      throw new Error('CORS_ORIGINS contains an invalid origin');
    }
    if (
      !['http:', 'https:'].includes(parsed.protocol) ||
      parsed.origin !== origin ||
      parsed.username ||
      parsed.password ||
      parsed.pathname !== '/' ||
      parsed.search ||
      parsed.hash ||
      origin === '*'
    ) {
      throw new Error('CORS_ORIGINS must contain only explicit HTTP(S) origins without paths');
    }
    if (nodeEnv === 'production' && parsed.protocol !== 'https:') {
      throw new Error('Production CORS_ORIGINS must use HTTPS');
    }
    return parsed.origin;
  });

  return [...new Set(origins)];
}

function positiveInteger(value: unknown, name: string, fallback: number): number {
  const parsed = value === undefined ? fallback : Number(value);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

export function validateEnvironment(
  environment: Record<string, unknown>,
): Record<string, unknown> {
  const databaseUrl = requiredString(environment, 'DATABASE_URL');
  let parsedDatabaseUrl: URL;
  try {
    parsedDatabaseUrl = new URL(databaseUrl);
  } catch {
    throw new Error('DATABASE_URL must be a valid PostgreSQL connection URL');
  }
  if (!['postgres:', 'postgresql:'].includes(parsedDatabaseUrl.protocol)) {
    throw new Error('DATABASE_URL must use PostgreSQL');
  }

  const nodeEnv = optionalString(environment, 'NODE_ENV') || 'production';
  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production');
  }

  const accessTokenSecret = requiredString(environment, 'JWT_ACCESS_SECRET');
  if (accessTokenSecret.length < 32) {
    throw new Error('JWT_ACCESS_SECRET must be at least 32 characters');
  }

  const corsOrigins = parseOrigins(
    requiredString(environment, 'CORS_ORIGINS'),
    nodeEnv,
  );
  const publicUrl = requiredString(environment, 'APP_PUBLIC_URL');
  let parsedPublicUrl: URL;
  try {
    parsedPublicUrl = new URL(publicUrl);
  } catch {
    throw new Error('APP_PUBLIC_URL must be a valid HTTP(S) URL');
  }
  if (!['http:', 'https:'].includes(parsedPublicUrl.protocol)) {
    throw new Error('APP_PUBLIC_URL must use HTTP or HTTPS');
  }
  if (nodeEnv === 'production' && parsedPublicUrl.protocol !== 'https:') {
    throw new Error('Production requires an HTTPS APP_PUBLIC_URL');
  }

  const mailHost = optionalString(environment, 'MAIL_HOST');
  const mailFrom = optionalString(environment, 'MAIL_FROM');
  const mailUser = optionalString(environment, 'MAIL_USER');
  const mailPassword = optionalString(environment, 'MAIL_PASSWORD');
  if (Boolean(mailUser) !== Boolean(mailPassword)) {
    throw new Error('MAIL_USER and MAIL_PASSWORD must be configured together');
  }
  if (nodeEnv === 'production' && (!mailHost || !mailFrom || !mailUser || !mailPassword)) {
    throw new Error('Production requires MAIL_HOST, MAIL_FROM, MAIL_USER, and MAIL_PASSWORD');
  }

  const mailPort = positiveInteger(environment.MAIL_PORT, 'MAIL_PORT', 587);
  const mailSecureValue = environment.MAIL_SECURE;
  let mailSecure: boolean;
  if (mailSecureValue === undefined) {
    mailSecure = mailPort === 465;
  } else if (mailSecureValue === true || mailSecureValue === 'true') {
    mailSecure = true;
  } else if (mailSecureValue === false || mailSecureValue === 'false') {
    mailSecure = false;
  } else {
    throw new Error('MAIL_SECURE must be true or false');
  }

  return {
    ...environment,
    DATABASE_URL: databaseUrl,
    NODE_ENV: nodeEnv,
    PORT: positiveInteger(environment.PORT, 'PORT', 4000),
    ACCESS_TOKEN_TTL_SECONDS: positiveInteger(
      environment.ACCESS_TOKEN_TTL_SECONDS,
      'ACCESS_TOKEN_TTL_SECONDS',
      900,
    ),
    REFRESH_TOKEN_TTL_DAYS: positiveInteger(
      environment.REFRESH_TOKEN_TTL_DAYS,
      'REFRESH_TOKEN_TTL_DAYS',
      30,
    ),
    REFRESH_COOKIE_NAME:
      optionalString(environment, 'REFRESH_COOKIE_NAME') || 'invoice_studio_refresh',
    JWT_ACCESS_SECRET: accessTokenSecret,
    MAIL_HOST: mailHost,
    MAIL_PORT: mailPort,
    MAIL_SECURE: mailSecure,
    MAIL_USER: mailUser,
    MAIL_PASSWORD: mailPassword,
    MAIL_FROM: mailFrom,
    APP_PUBLIC_URL: publicUrl,
    CORS_ORIGINS: corsOrigins.join(','),
    FIREBASE_PROJECT_ID:
      optionalString(environment, 'FIREBASE_PROJECT_ID') || 'invoicestudio-decb1',
  };
}
