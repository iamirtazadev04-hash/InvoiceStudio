import type { MetadataRoute } from "next";
import { publicSiteOrigin } from "../lib/seo";

export default function sitemap(): MetadataRoute.Sitemap {
  if (!publicSiteOrigin) return [];

  return [
    {
      url: new URL("/", publicSiteOrigin).href,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: new URL("/create", publicSiteOrigin).href,
      changeFrequency: "monthly",
      priority: 0.8,
    },
  ];
}
