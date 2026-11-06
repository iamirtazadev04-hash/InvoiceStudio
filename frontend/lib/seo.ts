/** Public origin used for canonical metadata, robots.txt, and sitemap.xml. */
function resolvePublicSiteOrigin(): string | undefined {
  const configuredOrigin = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const vercelProjectOrigin = process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_ENV === "production" && process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : undefined;
  const candidate = configuredOrigin || vercelProjectOrigin;

  if (!candidate) return undefined;

  const url = new URL(candidate);
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new Error("NEXT_PUBLIC_SITE_URL must use http or https.");
  }

  return url.origin;
}

export const publicSiteOrigin = resolvePublicSiteOrigin();
