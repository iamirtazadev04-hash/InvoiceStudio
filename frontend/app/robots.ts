import type { MetadataRoute } from "next";
import { publicSiteOrigin } from "../lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/create"],
      disallow: [
        "/dashboard",
        "/login",
        "/signup",
        "/logout",
        "/forgot-password",
        "/reset-password",
        "/verify-email",
      ],
    },
    ...(publicSiteOrigin
      ? { sitemap: new URL("/sitemap.xml", publicSiteOrigin).href }
      : {}),
  };
}
