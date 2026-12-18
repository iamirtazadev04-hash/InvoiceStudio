"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import GalleryInvoicePreview, {
  GalleryInvoicePages,
  type GalleryInvoiceData,
  type GalleryLayout,
} from "./GalleryInvoicePreview";
import {
  downloadInvoiceElement,
  invoicePdfFilename,
} from "../invoices/invoicePdfExport";
import { INVOICE_FONT_PRESETS } from "../../lib/invoice/theme";
import { isFixedGalleryLayout } from "../../lib/invoice/galleryTemplates";
import { readLogoFile } from "../../lib/invoice/logo";
import styles from "./UseTemplate.module.css";

interface UseTemplateProps {
  name: string;
  layout: GalleryLayout;
  primary: string;
  secondary: string;
  font: string;
}

interface Item {
  id: number;
  name: string;
  description: string;
  quantity: string;
  rate: string;
}

const COLOURS = ["#1f6b4a", "#2f80c4", "#2b2a28", "#6b46b8", "#c0312f", "#d6c5a7", "#14867c", "#e0701f"];
const TERMS = [
  { label: "Due on receipt", days: 0 },
  { label: "Net 7", days: 7 },
  { label: "Net 14", days: 14 },
  { label: "Net 30", days: 30 },
];
const METHODS = ["Bank transfer", "Cash", "Card", "PayPal", "Cheque"];

function money(value: number): string {
  return `$${value.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function isoDate(offsetDays = 0, from?: string): string {
  const date = from ? new Date(`${from}T00:00:00`) : new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function longDate(iso: string): string {
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

/** Free PDF downloads a visitor gets without an account (kept in this browser). */
const FREE_DOWNLOADS = 2;
const FREE_DOWNLOADS_KEY = "invoicexd_free_downloads";

export default function UseTemplate({ name, layout, primary, secondary, font }: UseTemplateProps) {
  const pdfRef = useRef<HTMLDivElement>(null);
  const previewDialogRef = useRef<HTMLDialogElement>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  useEffect(() => {
    if (!previewOpen) return;
    const html = document.documentElement;
    const { overflow, scrollbarGutter } = html.style;
    html.style.overflow = "hidden";
    html.style.scrollbarGutter = "auto";
    return () => { html.style.overflow = overflow; html.style.scrollbarGutter = scrollbarGutter; };
  }, [previewOpen]);
  const [busy, setBusy] = useState<"" | "download" | "review">("");
  const [used, setUsed] = useState(0);
  const limitDialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    try {
      setUsed(Math.max(0, Number(window.localStorage.getItem(FREE_DOWNLOADS_KEY)) || 0));
    } catch {
      /* storage blocked: the count just starts from zero */
    }
  }, []);

  const left = Math.max(0, FREE_DOWNLOADS - used);
  const [error, setError] = useState("");

  const [logoUrl, setLogoUrl] = useState("");
  const [logoError, setLogoError] = useState("");
  const [business, setBusiness] = useState("");
  const [businessEmail, setBusinessEmail] = useState("");
  const [client, setClient] = useState("");
  const [clientEmail, setClientEmail] = useState("");
  const [number, setNumber] = useState("INV-0001");
  const [issued, setIssued] = useState(isoDate());
  const [due, setDue] = useState(isoDate(14));
  const [items, setItems] = useState<Item[]>([{ id: 1, name: "", description: "", quantity: "1", rate: "" }]);
  const [nextId, setNextId] = useState(2);
  const [discount, setDiscount] = useState("0");
  const [tax, setTax] = useState("0");
  const [terms, setTerms] = useState("Net 14");
  const [method, setMethod] = useState("Bank transfer");
  const [tagline, setTagline] = useState("");
  const [notes, setNotes] = useState("");
  const [fontId, setFontId] = useState("template");
  const [colour, setColour] = useState("");

  const fontFamily = fontId === "template"
    ? font
    : INVOICE_FONT_PRESETS.find((preset) => preset.id === fontId)?.fonts.display ?? font;
  const primaryColour = colour || primary;

  const data = useMemo<GalleryInvoiceData>(() => {
    const rows = items.map((item) => {
      const quantity = Number(item.quantity) || 0;
      const rate = Number(item.rate) || 0;
      return { item, quantity, rate, amount: quantity * rate };
    });
    const subtotal = rows.reduce((sum, row) => sum + row.amount, 0);
    const discountValue = (subtotal * Number(discount)) / 100;
    const taxValue = ((subtotal - discountValue) * Number(tax)) / 100;
    const totals = [{ label: "Subtotal", value: money(subtotal) }];
    if (discountValue > 0) totals.push({ label: `Discount (${discount}%)`, value: `-${money(discountValue)}` });
    if (taxValue > 0) totals.push({ label: `Tax (${tax}%)`, value: money(taxValue) });
    const senderName = business.trim() || "Your business";
    return {
      senderName,
      senderLine: businessEmail.trim(),
      senderAddress: tagline.trim(),
      logoInitial: senderName.charAt(0).toUpperCase(),
      ...(logoUrl ? { logoUrl } : {}),
      invoiceNumber: number.trim() || "INV-0001",
      issued: longDate(issued),
      due: longDate(due),
      clientName: client.trim() || "Client name",
      clientAddress: clientEmail.trim(),
      items: rows.map(({ item, quantity, rate, amount }) => ({
        id: String(item.id),
        description: item.name.trim() || "Item name",
        ...(item.description.trim() ? { detail: item.description.trim() } : {}),
        quantity: String(quantity),
        rate: money(rate),
        amount: money(amount),
      })),
      totals,
      totalDue: money(subtotal - discountValue + taxValue),
      terms: `Payment terms: ${terms} · ${method}`,
      notes: notes.trim(),
    };
  }, [items, discount, tax, business, businessEmail, tagline, logoUrl, number, issued, due, client, clientEmail, terms, method, notes]);

  function updateItem(id: number, patch: Partial<Item>) {
    setItems((current) => current.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  }

  function addItem() {
    setItems((current) => [...current, { id: nextId, name: "", description: "", quantity: "1", rate: "" }]);
    setNextId((value) => value + 1);
  }

  function changeTerms(label: string) {
    setTerms(label);
    const days = TERMS.find((entry) => entry.label === label)?.days;
    if (days !== undefined && issued) setDue(isoDate(days, issued));
  }

  async function handleLogo(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      setLogoUrl(await readLogoFile(file));
      setLogoError("");
    } catch (reason) {
      setLogoError(reason instanceof Error ? reason.message : "Could not use that logo.");
    }
  }

  async function preparePdf<T>(action: (target: HTMLElement) => Promise<T>): Promise<T> {
    const target = pdfRef.current;
    if (!target) throw new Error("The invoice is not ready.");
    await document.fonts?.ready;
    await Promise.all(Array.from(target.querySelectorAll("img")).map((image) => image.decode().catch(() => undefined)));
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    return action(target);
  }

  async function downloadPdf() {
    if (busy) return;
    if (left === 0) {
      limitDialogRef.current?.showModal();
      return;
    }
    setBusy("download");
    setError("");
    try {
      await preparePdf((target) => downloadInvoiceElement(target, invoicePdfFilename(data.invoiceNumber)));
      const next = used + 1;
      setUsed(next);
      try {
        window.localStorage.setItem(FREE_DOWNLOADS_KEY, String(next));
      } catch {
        /* ignore */
      }
    } catch {
      setError("The PDF could not be created. Please try again.");
    } finally {
      setBusy("");
    }
  }

  return (
    <main className={styles.page}>
      <header className={styles.top}>
        <div>
          <h1 className={styles.title}>Create Invoice</h1>
          <p className={styles.subtitle}>Turn your work into a beautifully clear invoice · {name}</p>
        </div>
        <div className={styles.actionsColumn}>
          <div className={styles.actions}>
            <Link href="/signup" className={`${styles.secondary} ${styles.linkButton}`}>Save invoice</Link>
            <button type="button" className={styles.primary} onClick={downloadPdf} disabled={Boolean(busy)}>
              {busy === "download" ? "Preparing PDF…" : "Download PDF"}
            </button>
          </div>
          <p className={`${styles.quota} ${left === 0 ? styles.quotaEmpty : ""}`} role="status">
            {left > 0
              ? `${left} of ${FREE_DOWNLOADS} free PDF downloads left. Sign up to create unlimited invoices.`
              : `You have used your ${FREE_DOWNLOADS} free PDF downloads. Sign up to keep creating invoices.`}
          </p>
        </div>
      </header>
      {error ? <p className={styles.error} role="alert">{error}</p> : null}

      <div className={styles.layout}>
        <div className={styles.column}>
          <section className={styles.card} aria-labelledby="details-heading">
            <h2 id="details-heading">Invoice details</h2>
            <span className={styles.fieldLabel}>Business logo</span>
            <div className={styles.logoRow}>
              <span className={styles.logoBox}>{logoUrl ? <img src={logoUrl} alt="Business logo" /> : "Logo"}</span>
              <label className={styles.ghostButton}>
                Upload logo
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={handleLogo} hidden />
              </label>
              <span className={logoError ? styles.logoError : styles.hint}>
                {logoError || "PNG, JPG or WebP, up to 5 MB"}
              </span>
            </div>
            <div className={styles.grid2}>
              <label className={styles.field}>Business name
                <input value={business} maxLength={60} onChange={(e) => setBusiness(e.target.value)} placeholder="e.g. Acme Corp" />
              </label>
              <label className={styles.field}>Business email
                <input type="email" value={businessEmail} maxLength={80} onChange={(e) => setBusinessEmail(e.target.value)} placeholder="billing@acme.com" />
              </label>
              <label className={styles.field}>Bill to
                <input value={client} maxLength={60} onChange={(e) => setClient(e.target.value)} placeholder="Client name (e.g. Olivia Rhye)" />
              </label>
              <label className={styles.field}>Client email
                <input type="email" value={clientEmail} maxLength={80} onChange={(e) => setClientEmail(e.target.value)} placeholder="client@email.com" />
              </label>
            </div>
            <div className={styles.grid3}>
              <label className={styles.field}>Invoice number
                <input value={number} maxLength={24} onChange={(e) => setNumber(e.target.value)} />
              </label>
              <label className={styles.field}>Issue date
                <input type="date" value={issued} onChange={(e) => setIssued(e.target.value)} />
              </label>
              <label className={styles.field}>Due date
                <input type="date" value={due} onChange={(e) => setDue(e.target.value)} />
              </label>
            </div>
          </section>

          <section className={styles.card} aria-labelledby="items-heading">
            <h2 id="items-heading">Items &amp; services</h2>
            <div className={styles.itemsHead}>
              <span>Item name</span><span>Qty</span><span>Rate</span><span>Amount</span><span />
            </div>
            {items.map((item) => {
              const amount = (Number(item.quantity) || 0) * (Number(item.rate) || 0);
              return (
                <div className={styles.itemBlock} key={item.id}>
                  <div className={styles.itemRow}>
                    <input value={item.name} maxLength={80} onChange={(e) => updateItem(item.id, { name: e.target.value })} placeholder="Brand strategy workshop" aria-label="Item name" />
                    <input type="number" min="0" value={item.quantity} onChange={(e) => updateItem(item.id, { quantity: e.target.value })} aria-label="Quantity" />
                    <input type="number" min="0" step="0.01" value={item.rate} onChange={(e) => updateItem(item.id, { rate: e.target.value })} placeholder="$0.00" aria-label="Rate" />
                    <strong>{money(amount)}</strong>
                    <button type="button" className={styles.remove} onClick={() => setItems((c) => c.filter((entry) => entry.id !== item.id))} disabled={items.length === 1} aria-label="Remove item">×</button>
                  </div>
                  <input className={styles.itemDescription} value={item.description} maxLength={120} onChange={(e) => updateItem(item.id, { description: e.target.value })} placeholder="Add item description" aria-label="Item description" />
                </div>
              );
            })}
            <button type="button" className={styles.link} onClick={addItem}>+ Add another item</button>
            <div className={styles.grid2}>
              <label className={styles.field}>Discount
                <select value={discount} onChange={(e) => setDiscount(e.target.value)}>
                  {["0", "5", "10", "15", "20"].map((value) => <option key={value} value={value}>{value}%</option>)}
                </select>
              </label>
              <label className={styles.field}>Tax
                <select value={tax} onChange={(e) => setTax(e.target.value)}>
                  <option value="0">No tax (0%)</option>
                  {["5", "10", "15", "18", "20"].map((value) => <option key={value} value={value}>{value}%</option>)}
                </select>
              </label>
            </div>
          </section>

          <section className={styles.card} aria-labelledby="payment-heading">
            <h2 id="payment-heading">Payment &amp; notes</h2>
            <div className={styles.grid2}>
              <label className={styles.field}>Payment terms
                <select value={terms} onChange={(e) => changeTerms(e.target.value)}>
                  {TERMS.map((entry) => <option key={entry.label} value={entry.label}>{entry.label}</option>)}
                </select>
              </label>
              <label className={styles.field}>Payment method
                <select value={method} onChange={(e) => setMethod(e.target.value)}>
                  {METHODS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
                </select>
              </label>
            </div>
            <label className={styles.field}>Brand tagline
              <input value={tagline} maxLength={255} onChange={(e) => setTagline(e.target.value)} placeholder="e.g. Design with purpose" />
            </label>
            <label className={styles.field}>Notes
              <textarea value={notes} maxLength={600} rows={3} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. Thank you for your business! Payment is due within 14 days." />
            </label>
          </section>
        </div>

        <aside className={styles.column}>
          <section className={styles.card} aria-labelledby="preview-heading">
            <h2 id="preview-heading">Live preview</h2>
            <div className={styles.sheet}>
              <GalleryInvoicePreview
                layout={layout}
                primaryColor={primaryColour}
                secondaryColor={secondary}
                fontFamily={fontFamily}
                data={data}
              />
            <div className={styles.sheetOverlay}>
                <button type="button" className={styles.overlayPrimary} onClick={() => { setPreviewOpen(true); previewDialogRef.current?.showModal(); }}>Preview</button>
                <Link className={styles.overlaySecondary} href="/templates">Change template</Link>
              </div>
            </div>
            <dialog
              ref={previewDialogRef}
              className={styles.modal}
              data-lenis-prevent
              aria-label="Invoice preview"
              onClose={() => { setPreviewOpen(false); if (document.activeElement instanceof HTMLElement) document.activeElement.blur(); }}
              onClick={(event) => { if (event.target === event.currentTarget) previewDialogRef.current?.close(); }}
            >
              <div className={styles.modalContent}>
                <div className={styles.modalBar}>
                  <strong>{name}</strong>
                  <button type="button" className={styles.modalClose} onClick={() => previewDialogRef.current?.close()}>Close</button>
                </div>
                <div className={styles.modalSheet}>
                  <GalleryInvoicePreview layout={layout} primaryColor={primaryColour} secondaryColor={secondary} fontFamily={fontFamily} data={data} />
                </div>
              </div>
            </dialog>
          </section>
          <section className={styles.card} aria-labelledby="customize-heading">
            <h2 id="customize-heading">Customize invoice</h2>
            <label className={styles.field}>Font
              <select value={fontId} onChange={(e) => setFontId(e.target.value)}>
                <option value="template">Template default</option>
                {INVOICE_FONT_PRESETS.map((preset) => <option key={preset.id} value={preset.id}>{preset.label}</option>)}
              </select>
            </label>
            {/* Fixed-palette templates keep their own colours, so the picker only applies to the others. */}
            {isFixedGalleryLayout(layout) ? null : (
              <>
              <span className={styles.fieldLabel}>Colour</span>
              <div className={styles.swatches} role="group" aria-label="Invoice colour">
                <button type="button" className={`${styles.swatch} ${styles.swatchReset}`} aria-pressed={!colour} aria-label="Template colour" onClick={() => setColour("")} style={{ background: primary }} />
                {COLOURS.map((hex) => (
                  <button key={hex} type="button" className={styles.swatch} aria-pressed={colour === hex} aria-label={`Use colour ${hex}`} onClick={() => setColour(hex)} style={{ background: hex }} />
                ))}
              </div>
                </>
            )}
          </section>
        </aside>
      </div>

      {/* Full-size A4 pages the PDF is captured from; kept behind the page, never shown. */}
      <div ref={pdfRef} className={styles.pdfSource} aria-hidden="true">
        <GalleryInvoicePages
          layout={layout}
          primaryColor={primaryColour}
          secondaryColor={secondary}
          fontFamily={fontFamily}
          data={data}
          pdfMode
        />
      </div>
      <dialog
        ref={limitDialogRef}
        className={styles.limitDialog}
        aria-labelledby="limit-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) limitDialogRef.current?.close();
        }}
      >
        <div className={styles.limitBody}>
          <h2 id="limit-title">Sign up to keep creating invoices</h2>
          <p>
            You have used your {FREE_DOWNLOADS} free PDF downloads. Create a free account to make more invoices, save them and send them to your clients.
          </p>
          <div className={styles.limitActions}>
            <Link href="/signup" className={styles.primary + " " + styles.linkButton}>Sign up free</Link>
            <Link href="/login" className={styles.secondary + " " + styles.linkButton}>Log in</Link>
            <button type="button" className={styles.limitClose} onClick={() => limitDialogRef.current?.close()}>Not now</button>
          </div>
        </div>
      </dialog>
    </main>
  );
}
