import type { MetadataRoute } from "next";
import { publicSiteOrigin } from "../lib/seo";

export default function robots(): MetadataRoute.Robots {
  // Block all crawlers on non-production environments (staging, preview, etc.)
  if (process.env.NEXT_PUBLIC_VERCEL_ENV !== "production") {
    return {
      rules: { userAgent: "*", disallow: "/" },
    };
  }

  const base = publicSiteOrigin || "https://invoicexd.com";

  return {
    rules: {
      userAgent: "*",
      allow: [
        "/",
        "/about",
        "/create",
        "/templates",
        "/help",
        "/login",
        "/signup",
        "/privacy-policy",
        "/terms",
        "/cookie-policy",
      ],
      disallow: [
        "/dashboard",
        "/clients",
        "/settings",
        "/logout",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
        "/api/",
      ],
    },
    sitemap: new URL("/sitemap.xml", base).href,
  };
}
