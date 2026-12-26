import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=()",
  },
  ...(process.env.NODE_ENV === "production"
    ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
    : []),
];

const isProduction = process.env.VERCEL_ENV === "production";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          ...securityHeaders,
          // Block crawlers on staging/preview — only production gets indexed
          ...(!isProduction
            ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]
            : []),
        ],
      },
      // These pages are opened from emails with a private token, so other requests get the origin only
      ...["/reset-password", "/verify-email"].map((source) => ({
        source,
        headers: [{ key: "Referrer-Policy", value: "strict-origin" }],
      })),
    ];
  },
  async rewrites() {
    const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL?.replace(/\/+$/, "");
    const afterFiles = [
      ...(apiBaseUrl?.startsWith("http")
        ? [{ source: "/api/v1/:path*", destination: `${apiBaseUrl}/:path*` }]
        : []),
      {
        source: "/__/auth/:path*",
        destination: "https://invoicestudio-b9ca9.firebaseapp.com/__/auth/:path*",
      },
    ];
    return { afterFiles };
  },
};

export default nextConfig;
