export function validateEnvironment(
  environment: Record<string, unknown>,
): Record<string, unknown> {
  const databaseUrl =
    environment.DATABASE_URL ||
    'postgresql://neondb_owner:npg_QLxK6TsSp4hd@ep-shiny-pine-bdoihx0h-pooler.c-8.us-east-2.aws.neon.tech/neondb?sslmode=require';

  const nodeEnv = environment.NODE_ENV ?? 'production';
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

  const publicUrl =
    environment.APP_PUBLIC_URL ?? 'https://invoice-studio-lyart.vercel.app';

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
    JWT_ACCESS_SECRET:
      environment.JWT_ACCESS_SECRET ||
      'InvoiceStudioSuperSecret2024xK9mP3qR7wL1nV5tY8',
    MAIL_HOST: environment.MAIL_HOST ?? 'smtp.gmail.com',
    MAIL_PORT: mailPort,
    MAIL_SECURE: mailSecure,
    MAIL_FROM: environment.MAIL_FROM ?? 'Invoice Studio <no-reply@gmail.com>',
    APP_PUBLIC_URL: publicUrl,
    CORS_ORIGINS:
      environment.CORS_ORIGINS ?? 'https://invoice-studio-lyart.vercel.app',
  };
}
