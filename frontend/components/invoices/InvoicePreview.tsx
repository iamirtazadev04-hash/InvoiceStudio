"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type { InvoiceCalculationResult } from "../../lib/invoice/calculations";
import {
  getInvoiceTemplateBaseLayout,
  invoiceThemeStyle,
  isInvoiceTemplateId,
  normalizeHexColor,
  resolveInvoiceTheme,
  type InvoiceThemeSelection,
} from "../../lib/invoice/theme";
import type { Invoice } from "../../lib/invoice/types";
import { getTemplateSchema, hasTemplateField } from "../../lib/invoice/templateSchemas";
import { formatCurrencyAmount } from "../../lib/format/currency";
import { ensureInvoiceFonts } from "./invoiceFontLoading";
import {
  createInvoicePdfBlob,
  downloadInvoiceElement,
  invoicePdfFilename,
} from "./invoicePdfExport";
import {
  createInvoicePreviewModel,
  type InvoicePreviewModel,
} from "./invoicePreviewModel";
import InvoiceShareActions from "./InvoiceShareActions";
import styles from "./InvoicePreview.module.css";

type InvoicePreviewProps = {
  invoice: Invoice;
  calculation: InvoiceCalculationResult;
  autoDownload?: boolean;
  fallbackTheme?: InvoiceThemeSelection;
  onExportStateChange?: (isExporting: boolean) => void;
  showShareActions?: boolean;
  compact?: boolean;
  fitToViewport?: boolean;
  livePreviewOnly?: boolean;
  hideToolbar?: boolean;
  onExpand?: () => void;
  sectionClassName?: string;
  viewportClassName?: string;
  taxLabel?: string;
  workspaceInitials?: string;
  onSendEmail?: () => Promise<{ sentTo: string; publicUrl: string; status: string }>;
  onGetPublicLink?: () => Promise<{ publicUrl: string }>;
  bankDetails?: Record<string, string> | null;
  previewModel?: InvoicePreviewModel;
};

type PrintState = "idle" | "preparing" | "dialog" | "error";
type PdfExportState = "idle" | "preparing" | "exporting" | "success" | "error";

const PRINT_BODY_CLASS = "invoice-print-active";
const PRINT_PREP_TIMEOUT_MS = 600;

function displayValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "—";
  }
  return String(value);
}

function formatDate(value: string): string {
  if (!value) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  }).format(date);
}

function formatShortDate(value: string): string {
  if (!value) return "—";
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const date = new Date(dateOnly ? `${value}T00:00:00Z` : value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "2-digit",
    timeZone: "UTC",
  }).format(date);
}

function formatClassicMoney(value: number, currency: string): string {
  return formatCurrencyAmount(value, currency);
}

function formatInputMoney(
  value: string | number | null | undefined,
  currency: string,
): string {
  if (value === null || value === undefined || String(value).trim() === "") {
    return "—";
  }
  const amount = Number(value);
  return Number.isFinite(amount) ? formatCurrencyAmount(amount, currency) : String(value);
}

function createPrintName(invoiceNumber: string): string {
  const safeNumber = invoiceNumber.trim().replace(/[^\w.-]+/g, "-");
  return "Invoice-" + (safeNumber || "Draft");
}

const BANK_DETAIL_LABELS: Record<string, string> = {
  bankname: "Bank",
  bankaccountnumber: "Account",
  accountnumber: "Account",
  accountname: "Account name",
  accounttitle: "Account name",
  iban: "IBAN",
  swift: "SWIFT/BIC",
  swiftbic: "SWIFT/BIC",
  routingnumber: "Routing number",
  sortcode: "Sort code",
};

function bankDetailRows(details?: Record<string, string> | null): Array<[string, string]> {
  if (!details) return [];
  return Object.entries(details)
    .map(([key, value]) => {
      const normalizedKey = key.toLowerCase().replace(/[^a-z]/g, "");
      const label =
        BANK_DETAIL_LABELS[normalizedKey] ??
        key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^[a-z]/, (letter) => letter.toUpperCase());
      return [label, String(value ?? "").trim()] as [string, string];
    })
    .filter(([, value]) => value.length > 0);
}

function ClassicInvoiceDocument({ preview }: { preview: InvoicePreviewModel }) {
  return (
    <div className={styles.classicLayout}>
      <header className={styles.classicMasthead}>
        <div>
          <h2>{displayValue(preview.sender.name)}</h2>
          <p>{preview.sender.tagline?.trim() || "Design with purpose."}</p>
        </div>
        <span>INVOICE</span>
      </header>

      <section className={styles.classicDetails} aria-label="Invoice recipient and dates">
        <div className={styles.classicClient}>
          <span className={styles.classicLabel}>BILL TO</span>
          <strong>{displayValue(preview.client.name)}</strong>
          {preview.client.email ? <p>{preview.client.email}</p> : null}
        </div>
        <div className={styles.classicInvoiceInfo}>
          <strong>{displayValue(preview.invoiceNumber)}</strong>
          <span>Issued {formatDate(preview.issuedAt)}</span>
          <span>Due {formatDate(preview.dueAt)}</span>
        </div>
      </section>

      <section className={styles.classicItems} aria-label="Invoice items">
        <div className={styles.classicTableHead}>
          <span>DESCRIPTION</span>
          <span>AMOUNT</span>
        </div>
        {preview.items.map((item) => (
          <div className={styles.classicItem} key={item.id}>
            <span>{item.description.trim() || "Item name required"}</span>
            <span>{formatClassicMoney(item.amount, preview.currency)}</span>
          </div>
        ))}
      </section>

      <section className={styles.classicTotal} aria-label="Total due">
        <span>Total due</span>
        <strong>{formatClassicMoney(preview.remainingBalance, preview.currency)}</strong>
      </section>
    </div>
  );
}

function MinimalInvoiceDocument({
  preview,
  workspaceInitials,
}: {
  preview: InvoicePreviewModel;
  workspaceInitials?: string;
}) {
  const initials = workspaceInitials || preview.sender.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className={styles.minimalLayout}>
      <header className={styles.minimalBrand}>
        <div className={styles.minimalMark}>{initials || "JS"}</div>
        <h2>{displayValue(preview.sender.name)}</h2>
      </header>

      <div className={styles.minimalOrnament} aria-hidden="true"><span /></div>

      <header className={styles.minimalInvoiceTitle}>
        <h3>INVOICE</h3>
        <strong>{displayValue(preview.invoiceNumber)}</strong>
      </header>

      <section className={styles.minimalDetails} aria-label="Invoice recipient and details">
        <div>
          <h4>BILL TO</h4>
          <strong>{displayValue(preview.client.name)}</strong>
          {preview.client.email ? <p>{preview.client.email}</p> : null}
          {preview.client.address ? <p className={styles.minimalAddress}>{preview.client.address}</p> : null}
        </div>
        <div className={styles.minimalDates}>
          <h4>DETAILS</h4>
          <p>Issued {formatDate(preview.issuedAt)}</p>
          <p>Due {formatDate(preview.dueAt)}</p>
          {preview.paymentTerms ? <p>{preview.paymentTerms}</p> : null}
        </div>
      </section>

      <section className={styles.minimalItems} aria-label="Invoice items">
        <div className={styles.minimalTableHead}>
          <span>DESCRIPTION</span><span>QTY</span><span>RATE</span><span>AMOUNT</span>
        </div>
        {preview.items.map((item) => (
          <div className={styles.minimalItem} key={item.id}>
            <span>{item.description.trim() || "Item name required"}</span>
            <span>{displayValue(item.quantity)}</span>
            <span>{formatClassicMoney(Number(item.unitPrice), preview.currency)}</span>
            <span>{formatClassicMoney(item.amount, preview.currency)}</span>
          </div>
        ))}
      </section>

      <section className={styles.minimalTotal} aria-label="Total due">
        <span>TOTAL DUE</span>
        <strong>{formatClassicMoney(preview.remainingBalance, preview.currency)}</strong>
      </section>
    </div>
  );
}

function StudioInvoiceDocument({ preview }: { preview: InvoicePreviewModel }) {
  return (
    <div className={styles.studioLayout}>
      <header className={styles.studioBrand}>
        <strong>{displayValue(preview.sender.name)}</strong>
        <span>{preview.sender.tagline?.trim() || "DESIGN WITH PURPOSE"}</span>
      </header>

      <h2 className={styles.studioInvoiceTitle}>INVOICE.</h2>

      <section className={styles.studioDetails} aria-label="Invoice details">
        <div>
          <h3>BILL TO</h3>
          <strong>{displayValue(preview.client.name)}</strong>
          {preview.client.email ? <p>{preview.client.email}</p> : null}
          {preview.client.address ? <p>{preview.client.address}</p> : null}
        </div>
        <div>
          <h3>INVOICE#</h3>
          <strong>{displayValue(preview.invoiceNumber)}</strong>
          <p>{formatDate(preview.issuedAt)}</p>
        </div>
        <div>
          <h3>DUE</h3>
          <strong>{formatDate(preview.dueAt)}</strong>
          {preview.paymentTerms ? <p>{preview.paymentTerms}</p> : null}
        </div>
      </section>

      <section className={styles.studioItems} aria-label="Invoice items">
        <div className={styles.studioTableHead}>
          <span>DESCRIPTION</span><span>QTY</span><span>RATE</span><span>AMOUNT</span>
        </div>
        {preview.items.map((item) => (
          <div className={styles.studioItem} key={item.id}>
            <span>{item.description.trim() || "Item name required"}</span>
            <span>{displayValue(item.quantity)}</span>
            <span>{formatClassicMoney(Number(item.unitPrice), preview.currency)}</span>
            <span>{formatClassicMoney(item.amount, preview.currency)}</span>
          </div>
        ))}
      </section>

      <footer className={styles.studioSummary}>
        {preview.notes ? <p>{preview.notes}</p> : <span />}
        <div className={styles.studioTotal} aria-label="Total due">
          <span>TOTAL DUE</span>
          <strong>{formatClassicMoney(preview.remainingBalance, preview.currency)}</strong>
        </div>
      </footer>
    </div>
  );
}

function EssentialInvoiceDocument({ preview }: { preview: InvoicePreviewModel }) {
  const taxPercent = Number.isFinite(preview.taxRate)
    ? new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(preview.taxRate * 100)
    : "0";
  const termDays = Number(preview.paymentTerms.match(/\d+/)?.[0]) || 14;
  const elapsedDays = Math.min(termDays, Math.max(1, Math.round(termDays * 0.64)));

  return (
    <div className={styles.essentialLayout}>
      <header className={styles.essentialHero}>
        <div className={styles.essentialBrand}>
          <strong>{displayValue(preview.sender.name)}</strong>
        </div>
        <div className={styles.essentialHeadline}>
          <div>
            <h2>INVOICE</h2>
            <p>{displayValue(preview.invoiceNumber)} · {preview.sender.tagline?.trim() || "DESIGN WITH PURPOSE"}</p>
          </div>
          <div className={styles.essentialAmount}>
            <span>AMOUNT</span>
            <strong>{formatClassicMoney(preview.totalAmount, preview.currency)}</strong>
            {preview.paymentTerms ? <p>{preview.paymentTerms}</p> : null}
          </div>
        </div>
        <section className={styles.essentialTimeline} aria-label="Invoice payment timeline">
          <div className={styles.essentialTimelineLabels}>
            <span><small>ISSUED</small><strong>{formatShortDate(preview.issuedAt)}</strong></span>
            <span><small>{preview.paymentTerms || "PAYMENT TERMS"}</small><strong>Day {elapsedDays} of {termDays}</strong></span>
            <span><small>DUE</small><strong>{formatShortDate(preview.dueAt)}</strong></span>
          </div>
          <div className={styles.essentialTrack}><span /></div>
        </section>
      </header>

      <div className={styles.essentialBody}>
        <section className={styles.essentialCards} aria-label="Billing and payment information">
          <div>
            <span>BILL TO</span>
            <strong>{displayValue(preview.client.name)}</strong>
            {preview.client.email ? <p>{preview.client.email}</p> : null}
          </div>
          <div>
            <span>ADDRESS</span>
            <strong>{preview.client.address?.split("\n")[0] || "—"}</strong>
            {preview.client.address?.split("\n").slice(1).join(", ") ? (
              <p>{preview.client.address.split("\n").slice(1).join(", ")}</p>
            ) : null}
          </div>
          <div>
            <span>PAYMENT</span>
            <strong>{preview.paymentMethod || "Payment method"}</strong>
            <p>Details · {preview.currency} {formatClassicMoney(preview.paidAmount, preview.currency)}</p>
          </div>
        </section>

        <section className={styles.essentialItems} aria-label="Invoice items">
          <div className={styles.essentialTableHead}>
            <span>DESCRIPTION</span><span>QTY</span><span>RATE</span><span>AMOUNT</span>
          </div>
          {preview.items.map((item) => (
            <div className={styles.essentialItem} key={item.id}>
              <span>{item.description.trim() || "Item name required"}</span>
              <span>{displayValue(item.quantity)}</span>
              <span>{formatClassicMoney(Number(item.unitPrice), preview.currency)}</span>
              <span>{formatClassicMoney(item.amount, preview.currency)}</span>
            </div>
          ))}
        </section>

        <section className={styles.essentialTotals} aria-label="Invoice totals">
          <div><span>Subtotal</span><span>{formatClassicMoney(preview.subtotal, preview.currency)}</span></div>
          {preview.discountAmount > 0 ? (
            <div><span>Discount</span><span>−{formatClassicMoney(preview.discountAmount, preview.currency)}</span></div>
          ) : null}
          <div><span>Tax ({taxPercent}%)</span><span>{formatClassicMoney(preview.taxAmount, preview.currency)}</span></div>
          {preview.shippingAmount > 0 ? (
            <div><span>Shipping</span><span>{formatClassicMoney(preview.shippingAmount, preview.currency)}</span></div>
          ) : null}
          <div className={styles.essentialGrandTotal}>
            <strong>Total due</strong><strong>{formatClassicMoney(preview.remainingBalance, preview.currency)}</strong>
          </div>
        </section>
      </div>
    </div>
  );
}

function ExecutiveInvoiceDocument({
  preview,
  workspaceInitials,
}: {
  preview: InvoicePreviewModel;
  workspaceInitials?: string;
}) {
  const initials = workspaceInitials || preview.sender.name.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase();
  return (
    <div className={styles.executiveLayout}>
      <header className={styles.executiveBrand}>
        <h2>{displayValue(preview.sender.name)}</h2>
      </header>
      <div className={styles.executiveTitle}>
        <h3>Invoice</h3>
        <div className={styles.executiveMark}>{initials || "JS"}</div>
      </div>

      <section className={styles.executiveDetails} aria-label="Invoice recipient and dates">
        <div><span>BILLED TO</span><strong>{displayValue(preview.client.name)}</strong>{preview.client.email ? <p>{preview.client.email}</p> : null}</div>
        <div><span>ISSUED</span><strong>{formatDate(preview.issuedAt)}</strong><p>{displayValue(preview.invoiceNumber)}</p></div>
        <div><span>DUE DATE</span><strong>{formatDate(preview.dueAt)}</strong>{preview.paymentTerms ? <p>{preview.paymentTerms}</p> : null}</div>
      </section>

      <section className={styles.executiveItems} aria-label="Invoice items">
        {preview.items.map((item) => (
          <div className={styles.executiveItem} key={item.id}>
            <span className={styles.executiveDescription}>{item.description.trim() || "Item name required"}</span>
            <span className={styles.executiveRate}>{displayValue(item.quantity)} × {formatClassicMoney(Number(item.unitPrice), preview.currency)}</span>
            <span className={styles.executiveLeader} aria-hidden="true" />
            <strong>{formatClassicMoney(item.amount, preview.currency)}</strong>
          </div>
        ))}
      </section>

      <section className={styles.executiveTotal} aria-label="Total due">
        <span>TOTAL DUE</span>
        <strong>{formatClassicMoney(preview.remainingBalance, preview.currency)}</strong>
      </section>
      <div className={styles.executiveBottomRule} aria-hidden="true" />
    </div>
  );
}

function nextPaint(): Promise<void> {
  return new Promise((resolve) => {
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => resolve());
    });
  });
}

export default function InvoicePreview({
  invoice,
  calculation,
  autoDownload,
  fallbackTheme,
  onExportStateChange,
  showShareActions = true,
  compact = false,
  fitToViewport = false,
  livePreviewOnly = false,
  hideToolbar = false,
  onExpand,
  sectionClassName,
  viewportClassName,
  taxLabel,
  workspaceInitials,
  onSendEmail,
  onGetPublicLink,
  bankDetails,
  previewModel,
}: InvoicePreviewProps) {
  const previewRef = useRef<HTMLElement | null>(null);
  const compactViewportRef = useRef<HTMLDivElement | null>(null);
  const [compactScale, setCompactScale] = useState(0.45);
  const previousTitle = useRef<string | null>(null);
  const exportLock = useRef(false);
  const [isPdfActionBusy, setIsPdfActionBusy] = useState(false);
  const [printState, setPrintState] = useState<PrintState>("idle");
  const [pdfExportState, setPdfExportState] = useState<PdfExportState>("idle");
  const [pdfExportError, setPdfExportError] = useState("");
  const [pdfExportStyle, setPdfExportStyle] = useState(false);

  const preview = previewModel ?? createInvoicePreviewModel(invoice, calculation);
  const selectedTemplate = isInvoiceTemplateId(invoice.theme?.template)
    ? invoice.theme.template
    : "classic";
  const baseTemplate = getInvoiceTemplateBaseLayout(selectedTemplate);
  const selectedTemplateSchema = getTemplateSchema(baseTemplate);
  const templateHasField = (name: string) => hasTemplateField(selectedTemplateSchema, name);
  const templateClass = styles[
    `paper${baseTemplate[0].toUpperCase()}${baseTemplate.slice(1)}` as keyof typeof styles
  ];
  const resolvedTheme = useMemo(
    () => resolveInvoiceTheme(invoice.theme, fallbackTheme),
    [invoice.theme, fallbackTheme],
  );
  const resolvedThemeStyle = useMemo(
    () => invoiceThemeStyle(resolvedTheme),
    [resolvedTheme],
  );
  const exportPageSize = baseTemplate === "minimal"
    ? "minimal"
    : baseTemplate === "studio"
      ? "studio"
      : baseTemplate === "essential"
        ? "essential"
        : baseTemplate === "executive"
          ? "executive"
          : "a4";
  const exportBackgroundColor = baseTemplate === "minimal"
    ? "#f4ead8"
    : baseTemplate === "studio"
      ? "#080604"
      : baseTemplate === "executive"
        ? "#f1f4fb"
        : baseTemplate === "essential"
          ? "#ffffff"
          : resolvedTheme.pageBackground;
  const studioAccent =
    normalizeHexColor(invoice.theme?.accentColor) ??
    normalizeHexColor(fallbackTheme?.accentColor) ??
    selectedTemplateSchema.defaultAccentColor;

  useEffect(() => {
    if (!compact || !compactViewportRef.current) return;
    const viewport = compactViewportRef.current;
    const updateScale = () => {
      const paper = previewRef.current;
      if (!paper) return;
      const pageWidth = paper.offsetWidth || 794;
      const pageHeight = Math.max(paper.scrollHeight, paper.offsetHeight) || 1123;
      setCompactScale(Math.min(
        1,
        viewport.clientWidth / pageWidth,
        viewport.clientHeight / pageHeight,
      ));
    };
    const observer = new ResizeObserver(updateScale);
    observer.observe(viewport);
    if (previewRef.current) observer.observe(previewRef.current);
    updateScale();
    return () => observer.disconnect();
  }, [compact, baseTemplate]);

  useEffect(() => {
    function finishPrint() {
      document.body.classList.remove(PRINT_BODY_CLASS);
      if (previousTitle.current !== null) {
        document.title = previousTitle.current;
        previousTitle.current = null;
      }
      setPrintState("idle");
    }

    window.addEventListener("afterprint", finishPrint);
    return () => {
      window.removeEventListener("afterprint", finishPrint);
      document.body.classList.remove(PRINT_BODY_CLASS);
      if (previousTitle.current !== null) {
        document.title = previousTitle.current;
      }
    };
  }, []);

  useEffect(() => {
    if (pdfExportState === "success" || pdfExportState === "error") {
      setPdfExportState("idle");
      setPdfExportError("");
    }
  }, [invoice, calculation]);

  // Auto-trigger PDF download when opened from the dashboard "Download PDF" action
  const autoDownloadTriggered = useRef(false);
  useEffect(() => {
    if (!autoDownload || autoDownloadTriggered.current) return;
    autoDownloadTriggered.current = true;
    // Small delay to let the preview render fully
    const timer = setTimeout(() => {
      handleDownloadPdf();
    }, 800);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDownload]);

  async function withPreparedPdf<T>(
    action: (element: HTMLElement) => Promise<T>,
  ): Promise<T> {
    if (exportLock.current) throw new Error("Another PDF action is already in progress.");
    if (!previewRef.current) throw new Error("The invoice preview is not ready.");

    exportLock.current = true;
    setIsPdfActionBusy(true);
    onExportStateChange?.(true);
    setPdfExportStyle(true);
    let multipageTarget: HTMLElement | null = null;
    let previousMinHeight = "";
    let previousMinHeightPriority = "";
    let previousMultipageAttribute: string | null = null;

    try {
      await nextPaint();

      const target = previewRef.current;
      if (!target) throw new Error("The invoice preview is not ready.");

      await ensureInvoiceFonts(target, resolvedTheme);
      await nextPaint();

      const images = Array.from(target.querySelectorAll("img"));
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
      await nextPaint();

      const pageHeight = selectedTemplate === "minimal"
        ? 834
        : selectedTemplate === "studio"
          ? 778
          : selectedTemplate === "essential"
            ? 838
            : selectedTemplate === "executive"
              ? 891
              : 1123;
      const pageCount = Math.max(1, Math.ceil(target.scrollHeight / pageHeight));
      if (pageCount > 1) {
        multipageTarget = target;
        previousMinHeight = target.style.getPropertyValue("min-height");
        previousMinHeightPriority = target.style.getPropertyPriority("min-height");
        previousMultipageAttribute = target.getAttribute("data-pdf-multipage");
        target.setAttribute("data-pdf-multipage", "true");
        target.style.setProperty("min-height", `${pageCount * pageHeight}px`, "important");
        await nextPaint();
      }

      return await action(target);
    } finally {
      if (multipageTarget) {
        if (previousMinHeight) {
          multipageTarget.style.setProperty("min-height", previousMinHeight, previousMinHeightPriority);
        } else {
          multipageTarget.style.removeProperty("min-height");
        }
        if (previousMultipageAttribute === null) {
          multipageTarget.removeAttribute("data-pdf-multipage");
        } else {
          multipageTarget.setAttribute("data-pdf-multipage", previousMultipageAttribute);
        }
      }
      setPdfExportStyle(false);
      setIsPdfActionBusy(false);
      onExportStateChange?.(false);
      exportLock.current = false;
    }
  }

  async function handleDownloadPdf() {
    if (isPdfActionBusy) return;
    setPdfExportError("");
    setPdfExportState("preparing");
    try {
      await withPreparedPdf(async (target) => {
        setPdfExportState("exporting");
        await downloadInvoiceElement(
          target,
          invoicePdfFilename(invoice.invoiceNumber),
          {
            backgroundColor: exportBackgroundColor,
            pageSize: exportPageSize,
          },
        );
      });
      setPdfExportState("success");
    } catch (error) {
      console.error("Could not export the invoice PDF.", error);
      setPdfExportError(
        error instanceof Error
          ? error.message
          : "PDF download failed. Please try again.",
      );
      setPdfExportState("error");
    }
  }

  async function createPdfFileForSharing(): Promise<File> {
    if (typeof File === "undefined") {
      throw new Error("This browser cannot create a shareable PDF file.");
    }
    const filename = invoicePdfFilename(invoice.invoiceNumber);
    return withPreparedPdf(async (target) => {
      const blob = await createInvoicePdfBlob(target, filename, {
        backgroundColor: exportBackgroundColor,
        pageSize: exportPageSize,
      });
      return new File([blob], filename, { type: "application/pdf" });
    });
  }

  async function handlePrint() {
    if (printState === "preparing" || !previewRef.current) return;

    const target = previewRef.current;
    setPrintState("preparing");

    const preparation = (async () => {
      await ensureInvoiceFonts(target, resolvedTheme).catch(() => undefined);
      const images = Array.from(target.querySelectorAll("img"));
      await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    })();
    await Promise.race([
      preparation,
      new Promise<void>((resolve) =>
        window.setTimeout(resolve, PRINT_PREP_TIMEOUT_MS),
      ),
    ]);

    if (typeof window.print !== "function") {
      document.body.classList.remove(PRINT_BODY_CLASS);
      setPrintState("error");
      console.error("Printing is not available in this browser.");
      return;
    }

    previousTitle.current = document.title;
    document.title = createPrintName(invoice.invoiceNumber);
    document.body.classList.add(PRINT_BODY_CLASS);
    setPrintState("dialog");
    window.print();
  }

  const printMessage =
    printState === "preparing"
      ? "Preparing your A4 invoice…"
      : printState === "dialog"
        ? "In the print dialog, choose Save as PDF to download."
        : printState === "error"
          ? "Could not open printing. Try your browser’s Print command."
          : "";

  return (
    <section
      className={`${styles.previewSection}${compact ? ` ${styles.compactPreviewSection}` : ""}${fitToViewport ? ` ${styles.fitToViewportSection}` : ""}${livePreviewOnly ? ` ${styles.livePreviewOnlySection}` : ""}${sectionClassName ? ` ${sectionClassName}` : ""}`}
      aria-labelledby={compact ? undefined : "invoice-preview-title"}
      aria-label={compact ? (livePreviewOnly ? "Live invoice preview" : `Invoice ${displayValue(preview.invoiceNumber)} preview`) : undefined}
    >
      {!hideToolbar ? (
        <>
          <div className={styles.previewToolbar}>
            {livePreviewOnly ? (
              <>
                <h2>Live Preview</h2>
                <div className={styles.previewActions}>
                  {onExpand && !fitToViewport ? (
                    <button
                      className={styles.previewIconButton}
                      type="button"
                      aria-label="Expand live preview"
                      title="Expand live preview"
                      onClick={onExpand}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M8 3H5a2 2 0 0 0-2 2v3m13-5h3a2 2 0 0 1 2 2v3m0 8v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
                      </svg>
                    </button>
                  ) : null}
                  <button
                    className={styles.previewIconButton}
                    type="button"
                    aria-label="Download PDF"
                    title="Download PDF"
                    onClick={handleDownloadPdf}
                    disabled={isPdfActionBusy}
                    aria-busy={isPdfActionBusy}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M12 3v12m0 0 4-4m-4 4-4-4M5 17v4h14v-4" />
                    </svg>
                  </button>
                  <button
                    className={styles.previewIconButton}
                    type="button"
                    aria-label="Print invoice"
                    title="Print invoice"
                    onClick={handlePrint}
                    disabled={printState === "preparing"}
                    aria-busy={printState === "preparing"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                      <path d="M6 9V3h12v6M6 17H4a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M6 14h12v7H6z" />
                    </svg>
                  </button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <p className={styles.eyebrow}>DOCUMENT PREVIEW</p>
                  <h2 id={compact ? undefined : "invoice-preview-title"}>A4 invoice</h2>
                </div>
                <div className={styles.previewActions}>
                  <button
                    className={styles.printButton}
                    type="button"
                    onClick={handleDownloadPdf}
                    disabled={isPdfActionBusy}
                    aria-busy={isPdfActionBusy}
                  >
                    {pdfExportState === "preparing" || (isPdfActionBusy && pdfExportState === "idle")
                      ? "Preparing…"
                      : pdfExportState === "exporting"
                        ? "Generating PDF…"
                        : "Download PDF"}
                  </button>
                  <button
                    className={styles.secondaryButton}
                    type="button"
                    onClick={handlePrint}
                    disabled={printState === "preparing"}
                    aria-busy={printState === "preparing"}
                  >
                    {printState === "preparing" ? "Preparing…" : "Print"}
                  </button>
                </div>
              </>
            )}
          </div>
          <p className={styles.printInstructions}>
            Download the rendered invoice directly, or use Print to open your browser’s print dialog.
          </p>
        </>
      ) : null}
      {showShareActions ? (
        <InvoiceShareActions
          invoice={invoice}
          calculation={calculation}
          createPdfFile={createPdfFileForSharing}
          onDownloadPdf={handleDownloadPdf}
          onSendEmail={onSendEmail}
          onGetPublicLink={onGetPublicLink}
        />
      ) : null}
      <p
        className={printState === "error" ? styles.printError : styles.printStatus}
        role={printState === "error" ? "alert" : "status"}
        aria-live="polite"
      >
        {printMessage}
      </p>
      <p
        className={pdfExportState === "error" ? styles.printError : styles.printStatus}
        role={pdfExportState === "error" ? "alert" : "status"}
        aria-live="polite"
      >
        {pdfExportState === "preparing"
          ? "Preparing the invoice…"
          : pdfExportState === "exporting"
            ? "Generating and downloading the PDF…"
            : pdfExportState === "success"
              ? "PDF downloaded as " + invoicePdfFilename(invoice.invoiceNumber)
              : pdfExportState === "error"
                ? pdfExportError || "PDF download failed. Please try again."
                : ""}
      </p>

      <div
        className={`${styles.previewViewport}${compact && selectedTemplate === "minimal" ? ` ${styles.minimalPreviewViewport}` : ""}${compact && selectedTemplate === "studio" ? ` ${styles.studioPreviewViewport}` : ""}${compact && selectedTemplate === "essential" ? ` ${styles.essentialPreviewViewport}` : ""}${compact && selectedTemplate === "executive" ? ` ${styles.executivePreviewViewport}` : ""}${viewportClassName ? ` ${viewportClassName}` : ""}`}
        ref={compact ? compactViewportRef : undefined}
      >
        <div>
          <article
            ref={previewRef}
            className={`${styles.paper} ${templateClass}${pdfExportStyle ? ` ${styles.pdfExport}` : ""}${compact ? ` ${styles.compactPaper}` : ""}`}
            data-template={selectedTemplate}
            style={{
              ...resolvedThemeStyle,
              ...(baseTemplate === "studio" ? { "--invoice-studio-accent": studioAccent } : {}),
              ...(compact ? { transform: `scale(${compactScale})` } : {}),
            } as CSSProperties}
            aria-label={"Invoice " + displayValue(preview.invoiceNumber)}
          >
            {baseTemplate === "classic" ? (
              <ClassicInvoiceDocument preview={preview} />
            ) : null}
            {baseTemplate === "minimal" ? (
              <MinimalInvoiceDocument preview={preview} workspaceInitials={workspaceInitials} />
            ) : null}
            {baseTemplate === "studio" ? <StudioInvoiceDocument preview={preview} /> : null}
            {baseTemplate === "essential" ? <EssentialInvoiceDocument preview={preview} /> : null}
            {baseTemplate === "executive" ? (
              <ExecutiveInvoiceDocument preview={preview} workspaceInitials={workspaceInitials} />
            ) : null}
            <header className={styles.documentHeader}>
              <div>
                {preview.sender.logoUrl ? <img className={styles.documentLogo} src={preview.sender.logoUrl} alt="Business logo" /> : null}
                <p className={styles.documentEyebrow}>INVOICE</p>
                <h3>{displayValue(preview.sender.name)}</h3>
                {templateHasField("brandTagline") && preview.sender.tagline ? <p>{preview.sender.tagline}</p> : null}
                {preview.sender.email ? <p>{preview.sender.email}</p> : null}
                {preview.sender.phone ? <p>{preview.sender.phone}</p> : null}
                {preview.sender.address ? (
                  <p className={styles.address}>{preview.sender.address}</p>
                ) : null}
              </div>
              {workspaceInitials ? (
                <div className={styles.documentMark} aria-hidden="true">
                  {workspaceInitials}
                </div>
              ) : null}
            </header>

            <div className={styles.invoiceTitleRow}>
              <h4>Invoice</h4>
              <strong>{displayValue(preview.invoiceNumber)}</strong>
              {preview.poNumber ? <small>PO / VAT: {preview.poNumber}</small> : null}
            </div>

            <section className={styles.parties} aria-label="Invoice parties and dates">
              <div>
                <h5>Bill to</h5>
                <strong>{displayValue(preview.client.name)}</strong>
                {preview.client.company ? <p>{preview.client.company}</p> : null}
                {preview.client.email ? <p>{preview.client.email}</p> : null}
                {preview.client.phone ? <p>{preview.client.phone}</p> : null}
                {preview.client.address ? (
                  <p className={styles.address}>{preview.client.address}</p>
                ) : null}
              </div>
              <dl className={styles.invoiceDates}>
                <div>
                  <dt>Issue date</dt>
                  <dd suppressHydrationWarning>{formatDate(preview.issuedAt)}</dd>
                </div>
                <div>
                  <dt>Due date</dt>
                  <dd suppressHydrationWarning>{formatDate(preview.dueAt)}</dd>
                </div>
              </dl>
            </section>

            <table className={styles.itemsTable}>
              <thead>
                <tr>
                  <th scope="col">Description</th>
                  <th scope="col">Quantity</th>
                  <th scope="col">Unit price</th>
                  <th scope="col">Amount</th>
                </tr>
              </thead>
              <tbody>
                {preview.items.length > 0 ? (
                  preview.items.map((item) => (
                    <tr key={item.id}>
                      <th scope="row">
                        <span className={styles.itemDescription}>
                          {item.description.trim() || "⚠ Item name required"}
                        </span>
                        {item.subDescription ? (
                          <span className={styles.itemSubDescription}>
                            {item.subDescription}
                          </span>
                        ) : null}
                      </th>
                      <td>{displayValue(item.quantity)}</td>
                      <td>{formatInputMoney(item.unitPrice, preview.currency)}</td>
                      <td>{formatCurrencyAmount(item.amount, preview.currency)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className={styles.emptyItems} colSpan={4}>
                      No invoice items added.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>

            <div className={styles.documentBottom}>
              <div className={styles.documentNotes}>
                {templateHasField("paymentTerms") && preview.paymentTerms ? (
                  <section>
                    <h5>Payment terms</h5>
                    <p>{preview.paymentTerms}</p>
                  </section>
                ) : null}
                {templateHasField("notes") && preview.notes ? (
                  <section>
                    <h5>Notes</h5>
                    <p>{preview.notes}</p>
                  </section>
                ) : null}
                {templateHasField("bankDetails") && bankDetailRows(bankDetails).length > 0 ? (
                  <section>
                    <h5>Bank details</h5>
                    {bankDetailRows(bankDetails).map(([label, value], index) => (
                      <p key={`${label}-${index}`}>
                        <strong>{label}:</strong> {value}
                      </p>
                    ))}
                  </section>
                ) : null}
                {!preview.paymentTerms && !preview.notes && (!templateHasField("bankDetails") || bankDetailRows(bankDetails).length === 0) ? (
                  <p className={styles.thankYou}>Thank you for your business.</p>
                ) : null}
              </div>

              <dl className={styles.documentTotals}>
                <div>
                  <dt>Subtotal</dt>
                  <dd>{formatCurrencyAmount(preview.subtotal, preview.currency)}</dd>
                </div>
                {templateHasField("globalDiscountValue") && preview.discountType && preview.discountType !== "NONE" ? (
                  <div>
                    <dt>
                      Discount
                      {preview.discountType === "PERCENTAGE" &&
                      preview.discountValue !== undefined &&
                      preview.discountValue !== null &&
                      String(preview.discountValue).trim() !== ""
                        ? " (" + displayValue(preview.discountValue) + "%)"
                        : ""}
                    </dt>
                    <dd>−{formatCurrencyAmount(preview.discountAmount, preview.currency)}</dd>
                  </div>
                ) : null}
                {templateHasField("taxRate") && preview.taxAmount > 0 ? (
                  <div>
                    <dt>{taxLabel?.trim() || "Tax"}</dt>
                    <dd>{formatCurrencyAmount(preview.taxAmount, preview.currency)}</dd>
                  </div>
                ) : null}
              {templateHasField("shippingAmount") && preview.shippingAmount > 0 ? (
                <div>
                  <dt>Shipping</dt>
                  <dd>{formatCurrencyAmount(preview.shippingAmount, preview.currency)}</dd>
                </div>
              ) : null}
                <div className={styles.grandTotal}>
                  <dt>Total</dt>
                  <dd>{formatCurrencyAmount(preview.totalAmount, preview.currency)}</dd>
                </div>
                {templateHasField("depositPaid") && preview.paidAmount > 0 ? (
                  <div>
                    <dt>Paid</dt>
                    <dd>−{formatCurrencyAmount(preview.paidAmount, preview.currency)}</dd>
                  </div>
                ) : null}
                {templateHasField("depositPaid") && (preview.paidAmount > 0 || preview.remainingBalance !== preview.totalAmount) ? (
                  <div className={styles.balance}>
                    <dt>Remaining balance</dt>
                    <dd>{formatCurrencyAmount(preview.remainingBalance, preview.currency)}</dd>
                  </div>
                ) : null}
              </dl>
            </div>

            <footer className={styles.documentFooter}>
              <span>{displayValue(preview.sender.name)}</span>
              <span>{displayValue(preview.invoiceNumber)}</span>
            </footer>
          </article>
        </div>
      </div>
    </section>
  );
}
