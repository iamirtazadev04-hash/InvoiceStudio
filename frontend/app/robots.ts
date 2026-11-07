import type { MetadataRoute } from "next";
import { publicSiteOrigin } from "../lib/seo";

export default function robots(): MetadataRoute.Robots {
  const base = publicSiteOrigin || "https://invoice-studio-lyart.vercel.app";

  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/create", "/templates", "/help"],
      disallow: [
        "/dashboard",
        "/clients",
        "/settings",
        "/login",
        "/signup",
        "/logout",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
      ],
    },
    sitemap: new URL("/sitemap.xml", base).href,
  };
}
