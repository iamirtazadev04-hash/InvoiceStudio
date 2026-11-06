import type { Metadata } from "next";
import Link from "next/link";
import InvoiceBuilder from "../../components/invoices/InvoiceBuilder";
import { publicSiteOrigin } from "../../lib/seo";
import styles from "./create.module.css";

export const metadata: Metadata = {
  title: "Create an Invoice | Invoice Studio",
  description:
    "Create and download a professional invoice without creating an account. Your invoice remains a private local draft.",
  alternates: publicSiteOrigin
    ? { canonical: new URL("/create", publicSiteOrigin) }
    : undefined,
  openGraph: {
    type: "website",
    siteName: "Invoice Studio",
    title: "Create an Invoice | Invoice Studio",
    description:
      "Create and download a professional invoice without creating an account.",
    ...(publicSiteOrigin
      ? { url: new URL("/create", publicSiteOrigin).href }
      : {}),
  },
  twitter: {
    card: "summary",
    title: "Create an Invoice | Invoice Studio",
    description:
      "Create and download a professional invoice without creating an account.",
  },
};

export default function CreateInvoicePage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <Link className={styles.brand} href="/" aria-label="Invoice Studio home">
          <span className={styles.brandMark} aria-hidden="true">
            N
          </span>
          <span>INVOICE STUDIO</span>
        </Link>
        <Link className={styles.homeLink} href="/">
          <span aria-hidden="true">←</span>
          Back to homepage
        </Link>
      </header>

      <aside className={styles.draftNotice} aria-label="Local draft information">
        <span className={styles.noticeMark} aria-hidden="true">
          ✓
        </span>
        <p>
          <strong>Private local draft</strong>
          <span>
            Your invoice stays in this tab and is not saved to an account. Download
            the PDF before leaving this page.
          </span>
        </p>
      </aside>

      <InvoiceBuilder />
    </div>
  );
}
