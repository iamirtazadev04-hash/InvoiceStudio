import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    root: process.cwd(),
  },
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: "https://invoicestudio-decb1.firebaseapp.com/__/auth/:path*",
      },
    ];
  },
};

export default nextConfig;
