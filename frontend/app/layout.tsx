import type { Metadata } from "next";
import type { PropsWithChildren } from "react";
import { MotionProvider } from "../lib/motion/MotionProvider";
import { publicSiteOrigin } from "../lib/seo";
import "../styles/landing.css";

const siteTitle = "Free Online Invoice Maker | Invoice Studio";
const siteDescription =
  "Create and download professional invoices without an account. Review your totals, then prepare a WhatsApp or email draft to send yourself.";

export const metadata: Metadata = {
  metadataBase: publicSiteOrigin ? new URL(publicSiteOrigin) : undefined,
  title: siteTitle,
  description: siteDescription,
  alternates: publicSiteOrigin ? { canonical: publicSiteOrigin } : undefined,
  openGraph: {
    type: "website",
    siteName: "Invoice Studio",
    title: siteTitle,
    description: siteDescription,
    locale: "en_US",
    ...(publicSiteOrigin ? { url: publicSiteOrigin } : {}),
  },
  twitter: {
    card: "summary",
    title: siteTitle,
    description: siteDescription,
  },
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Aclonica&family=Archivo:wght@400;500;600;700&family=IBM+Plex+Mono&family=Inter:wght@400;700&display=swap"
          rel="stylesheet"
        />
      </head>
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
