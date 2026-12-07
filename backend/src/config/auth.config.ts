export function authConfiguration() {
  return {
    accessTokenTtlSeconds: Number(process.env.ACCESS_TOKEN_TTL_SECONDS ?? 900),
    refreshTokenTtlDays: Number(process.env.REFRESH_TOKEN_TTL_DAYS ?? 7),
    sessionAbsoluteTtlDays: Number(process.env.SESSION_ABSOLUTE_TTL_DAYS ?? 30),
    refreshCookieName: process.env.REFRESH_COOKIE_NAME ?? 'invoice_studio_refresh',
    cookieSameSite: process.env.COOKIE_SAME_SITE,
  };
}
