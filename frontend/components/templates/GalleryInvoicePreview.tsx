"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import styles from "./GalleryInvoicePreview.module.css";

export type GalleryLayout = "classic" | "banner" | "side" | "min";

interface GalleryInvoicePreviewProps {
  layout: GalleryLayout;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  decorative?: boolean;
}

const ITEMS = [
  { description: "Brand identity design", detail: "Logo, palette, usage guide", quantity: 1, rate: 1200 },
  { description: "Website layout", detail: "5 responsive pages", quantity: 5, rate: 240 },
  { description: "Copywriting", detail: "Per page", quantity: 5, rate: 60 },
  { description: "Revision rounds", detail: "Hourly", quantity: 4, rate: 45 },
];

function money(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function GalleryInvoicePreview({
  layout,
  primaryColor,
  secondaryColor,
  fontFamily,
  decorative = false,
}: GalleryInvoicePreviewProps) {
  const viewportRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const subtotal = ITEMS.reduce((sum, item) => sum + item.quantity * item.rate, 0);
  const tax = subtotal * 0.05;

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / 794);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={viewportRef}
      className={styles.viewport}
      aria-hidden={decorative || undefined}
    >
      <article
        className={`${styles.invoice} ${styles[layout]}`}
        style={{
          "--primary": primaryColor,
          "--secondary": secondaryColor,
          "--font-family": fontFamily,
          transform: `scale(${scale})`,
        } as CSSProperties}
      >
        <header className={styles.invoiceHeader}>
          <div className={styles.brand}>
            <div className={styles.logo}>N</div>
            <div>
              <b>Northline Studio</b>
              <span>billing@northline.example</span>
            </div>
          </div>
          <div className={styles.title}>
            <h2>Invoice</h2>
            <dl>
              <dt>Number</dt><dd>INV-0042</dd>
              <dt>Issued</dt><dd>05 Dec 2026</dd>
              <dt>Due</dt><dd>19 Dec 2026</dd>
            </dl>
          </div>
        </header>

        <section className={styles.parties}>
          <div>
            <h3>Billed to</h3>
            <p><b>Harbor &amp; Pine Ltd.</b><br />88 Market Road<br />Karachi, Pakistan</p>
          </div>
          <div>
            <h3>From</h3>
            <p><b>Northline Studio</b><br />14 Canal Street<br />Lahore, Pakistan</p>
          </div>
        </section>

        <table className={styles.items}>
          <thead>
            <tr>
              <th>Description</th>
              <th className={styles.number}>Qty</th>
              <th className={styles.number}>Rate</th>
              <th className={styles.number}>Amount</th>
            </tr>
          </thead>
          <tbody>
            {ITEMS.map((item) => (
              <tr key={item.description}>
                <td>{item.description}<small>{item.detail}</small></td>
                <td className={styles.number}>{item.quantity}</td>
                <td className={styles.number}>{money(item.rate)}</td>
                <td className={styles.number}>{money(item.quantity * item.rate)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <section className={styles.totals}>
          <div><span>Subtotal</span><span>{money(subtotal)}</span></div>
          <div><span>Tax (5%)</span><span>{money(tax)}</span></div>
          <div className={styles.due}><span>Total due</span><span>{money(subtotal + tax)}</span></div>
        </section>

        <footer className={styles.invoiceFooter}>
          <div>
            <h3>Payment terms</h3>
            <p>Pay within 14 days by bank transfer. Late payments may include a 2% monthly fee.</p>
          </div>
          <div>
            <h3>Thank you</h3>
            <p>We appreciate your business. Questions? Reply to billing@northline.example.</p>
          </div>
        </footer>
      </article>
    </div>
  );
}
