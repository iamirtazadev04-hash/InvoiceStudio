"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { paperVars } from "../../../components/landing-xd/brand";
import InvoicePaper, { type InvoiceVariant } from "../../../components/landing-xd/InvoicePaper";
import { downloadPaperPdf } from "../../../components/landing-xd/paperPdf";
import { readShared, type SharedInvoice } from "../../../components/landing-xd/shareLink";

const VARIANTS: InvoiceVariant[] = ["sunset", "indigo", "lime", "rose", "teal"];

export default function SharedInvoiceView() {
  const sheet = useRef<HTMLDivElement>(null);
  const [invoice, setInvoice] = useState<SharedInvoice | null>();

  useEffect(() => {
    const read = () => setInvoice(readShared(window.location.hash));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  if (invoice === undefined) return null;

  const download = () => {
    const svg = sheet.current?.querySelector("svg");
    if (svg && invoice) void downloadPaperPdf(svg, `Invoice-INV-0042-${invoice.b}.pdf`);
  };

  return (
    <main className="flex min-h-svh flex-col items-center gap-5 bg-[#f1ece6] px-4 py-8 text-[#1c1916]">
      {invoice ? (
        <>
          <div
            ref={sheet}
            className="w-full max-w-[520px] shadow-[0_30px_60px_-30px_rgba(40,28,20,.55)]"
            style={Object.fromEntries(invoice.col ? paperVars(invoice.col) : []) as CSSProperties}
          >
            <InvoicePaper
              variant={VARIANTS[invoice.v]}
              brand={invoice.b}
              client={invoice.c}
              currency={invoice.cur}
              taxRate={invoice.tax}
              due={invoice.due}
              items={invoice.items}
              col={invoice.col}
            />
          </div>
          <button type="button" onClick={download} className="cursor-pointer rounded-full border-0 bg-[#1c1916] px-8 py-3 font-semibold! text-white!">
            Download PDF
          </button>
        </>
      ) : (
        <p className="mt-20 text-lg">This invoice link is not complete.</p>
      )}
      <Link href="/" className="text-sm underline">
        Create your own on Invoice XD
      </Link>
    </main>
  );
}
