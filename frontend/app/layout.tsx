import type { Metadata } from "next";
import type { PropsWithChildren } from "react";
import { MotionProvider } from "../lib/motion/MotionProvider";
import "../styles/landing.css";

export const metadata: Metadata = {
  title: "Invoice Studio | The Nevon",
  description:
    "Create flawless invoices in 60 seconds. Review every detail, then forward instantly through WhatsApp or email.",
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en">
      <body>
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
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}
