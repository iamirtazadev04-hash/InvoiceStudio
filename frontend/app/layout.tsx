import type { Metadata } from "next";
import type { PropsWithChildren } from "react";
import Script from "next/script";
import { MotionProvider } from "../lib/motion/MotionProvider";
import { WorkspaceSidebarStateProvider } from "../components/layout/WorkspaceSidebarState";
import WorkspaceRouteTransition from "../components/layout/WorkspaceRouteTransition";
import ConfirmationProvider from "../components/ui/ConfirmationProvider";
import ToastProvider from "../components/ui/ToastProvider";
import ScrollToTopButton from "../components/ui/ScrollToTopButton";
import { publicSiteOrigin } from "../lib/seo";
import { invoiceFontVariables } from "./fonts";
import "../styles/tailwind.css";
import "../styles/landing.css";
import "../styles/dashboard.css";
import "../styles/sidebar-collapse.css";

const GTM_ID = "GTM-WPG5PPD2";

const siteTitle = "Free Online Invoice Maker | Invoice XD";
const siteDescription =
  "Create and download professional invoices without an account. Review your totals, then prepare a WhatsApp or email draft to send yourself.";

export const metadata: Metadata = {
  metadataBase: publicSiteOrigin ? new URL(publicSiteOrigin) : undefined,
  title: "Free Online Invoice Maker | Invoice XD",
  description: siteDescription,
  icons: {
    icon: [{ url: "/favicon.png", sizes: "64x64", type: "image/png" }],
    apple: "/apple-touch-icon.png",
  },
  alternates: publicSiteOrigin ? { canonical: publicSiteOrigin } : undefined,
  openGraph: {
    type: "website",
    siteName: "Invoice XD",
    title: "Free Online Invoice Maker | Invoice XD",
    description: siteDescription,
    locale: "en_US",
    ...(publicSiteOrigin ? { url: publicSiteOrigin } : {}),
  },
  twitter: {
    card: "summary",
    title: "Free Online Invoice Maker | Invoice XD",
    description: siteDescription,
  },
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en" className={invoiceFontVariables}>
      <head>
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`,
          }}
        />
      </head>
      <body>
        <noscript>
          <iframe
            src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <ToastProvider>
          <MotionProvider>
            <ConfirmationProvider>
              <WorkspaceSidebarStateProvider>
                <WorkspaceRouteTransition>{children}</WorkspaceRouteTransition>
                <ScrollToTopButton />
              </WorkspaceSidebarStateProvider>
            </ConfirmationProvider>
          </MotionProvider>
        </ToastProvider>
      </body>
    </html>
  );
}
