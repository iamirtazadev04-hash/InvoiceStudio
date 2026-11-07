import type { MetadataRoute } from "next";
import { publicSiteOrigin } from "../lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicSiteOrigin || "https://invoice-studio-lyart.vercel.app";
  const now = new Date();

  return [
    {
      url: new URL("/", base).href,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1.0,
    },
    {
      url: new URL("/create", base).href,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
    {
      url: new URL("/templates", base).href,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: new URL("/help", base).href,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.7,
    },
  ];
}
