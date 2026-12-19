"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { isFixedGalleryLayout, type GalleryLayout } from "../../lib/invoice/galleryTemplates";
import { readableOn, type InvoiceAppearance } from "../../lib/invoice/appearance";
import { ExtraLayoutContent } from "./GalleryExtraLayouts";
import styles from "./GalleryInvoicePreview.module.css";

export type { GalleryLayout };

export interface GalleryInvoiceData {
  senderName: string;
  senderLine: string;
  senderAddress: string;
  logoInitial: string;
  logoUrl?: string;
  invoiceNumber: string;
  issued: string;
  due: string;
  clientName: string;
  clientAddress: string;
  items: Array<{ id: string; description: string; detail?: string; quantity: string; rate: string; amount: string }>;
  totals: Array<{ label: string; value: string }>;
  totalDue: string;
  terms: string;
  notes: string;
}

interface GalleryInvoicePreviewProps {
  layout: GalleryLayout;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  decorative?: boolean;
  /** Show every A4 page the invoice runs to, one under another, so nothing is cut off. */
  paged?: boolean;
  /** With `paged`: scale a page down so it fits the window height; extra pages scroll inside the frame. */
  fit?: boolean;
  data?: GalleryInvoiceData;
}

function money(amount: number): string {
  return `$${amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const SAMPLE_ITEMS = [
  { description: "Brand identity design", detail: "Logo, palette, usage guide", quantity: 1, rate: 1200 },
  { description: "Website layout", detail: "5 responsive pages", quantity: 5, rate: 240 },
  { description: "Copywriting", detail: "Per page", quantity: 5, rate: 60 },
  { description: "Revision rounds", detail: "Hourly", quantity: 4, rate: 45 },
];
const SAMPLE_SUBTOTAL = SAMPLE_ITEMS.reduce((sum, item) => sum + item.quantity * item.rate, 0);
const SAMPLE_TAX = SAMPLE_SUBTOTAL * 0.05;

export const SAMPLE_DATA: GalleryInvoiceData = {
  senderName: "Northline Studio",
  senderLine: "billing@northline.example",
  senderAddress: "14 Canal Street\nLahore, Pakistan",
  logoInitial: "N",
  invoiceNumber: "INV-0042",
  issued: "05 Dec 2026",
  due: "19 Dec 2026",
  clientName: "Harbor & Pine Ltd.",
  clientAddress: "88 Market Road\nKarachi, Pakistan",
  items: SAMPLE_ITEMS.map((item) => ({
    id: item.description,
    description: item.description,
    detail: item.detail,
    quantity: String(item.quantity),
    rate: money(item.rate),
    amount: money(item.quantity * item.rate),
  })),
  totals: [
    { label: "Subtotal", value: money(SAMPLE_SUBTOTAL) },
    { label: "Tax (5%)", value: money(SAMPLE_TAX) },
  ],
  totalDue: money(SAMPLE_SUBTOTAL + SAMPLE_TAX),
  terms: "Pay within 14 days by bank transfer. Late payments may include a 2% monthly fee.",
  notes: "We appreciate your business. Questions? Reply to billing@northline.example.",
};

function MultiLine({ text }: { text: string }) {
  const lines = text.split("\n").filter((line) => line.trim());
  return (
    <>
      {lines.map((line, index) => (
        <span key={index}><br />{line}</span>
      ))}
    </>
  );
}

const A4_PAGE_HEIGHT = 1123;

interface GalleryTheme {
  layout: GalleryLayout;
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  /** Font for body text; omitted to keep the stylesheet default. */
  bodyFontFamily?: string;
}

function themeStyle(theme: GalleryTheme, style?: CSSProperties): CSSProperties {
  return {
    "--primary": theme.primaryColor,
    "--secondary": theme.secondaryColor,
    "--font-family": theme.fontFamily,
    ...(theme.bodyFontFamily ? { fontFamily: theme.bodyFontFamily } : {}),
    ...style,
  } as CSSProperties;
}

function appearanceClasses(appearance: InvoiceAppearance | undefined): string {
  if (!appearance) return "";
  const areas = appearance.bannerAreas ?? [];
  return [
    appearance.textColor ? styles.customInk : "",
    areas.includes("header") ? styles.bandHeader : "",
    areas.includes("sidebar") ? styles.bandSidebar : "",
    areas.includes("footer") ? styles.bandFooter : "",
  ].filter(Boolean).map((name) => ` ${name}`).join("");
}

function appearanceStyle(appearance: InvoiceAppearance | undefined): CSSProperties {
  return {
    ...(appearance?.textColor ? { "--ink": appearance.textColor } : {}),
    ...(appearance?.bannerColor
      ? { "--band": appearance.bannerColor, "--band-ink": readableOn(appearance.bannerColor) }
      : {}),
  } as CSSProperties;
}

/** One A4 page. The themed header repeats on every page; parties only on the first, totals and footer only on the last. */
function GalleryPage({
  layout,
  data,
  items,
  startIndex = 0,
  showParties,
  showSummary,
  className,
  style,
  pageRef,
}: {
  layout: GalleryLayout;
  data: GalleryInvoiceData;
  items: GalleryInvoiceData["items"];
  startIndex?: number;
  showParties: boolean;
  showSummary: boolean;
  className: string;
  style: CSSProperties;
  pageRef?: (element: HTMLElement | null) => void;
}) {
  if (isFixedGalleryLayout(layout)) {
    return (
      <article ref={pageRef} className={className} style={style} data-pdf-page={pageRef ? undefined : "true"}>
        <ExtraLayoutContent
          layout={layout}
          data={data}
          items={items}
          showParties={showParties}
          showSummary={showSummary}
          startIndex={startIndex}
        />
      </article>
    );
  }
  return (
    <article ref={pageRef} className={className} style={style} data-pdf-page={pageRef ? undefined : "true"}>
      <header className={styles.invoiceHeader}>
        <div className={styles.brand}>
          {data.logoUrl
            ? <img className={styles.logoImage} src={data.logoUrl} alt="" />
            : <div className={styles.logo}>{data.logoInitial}</div>}
          <div>
            <b>{data.senderName}</b>
            {data.senderLine ? <span>{data.senderLine}</span> : null}
          </div>
        </div>
        <div className={styles.title}>
          <h2>Invoice</h2>
          <dl>
            <dt>Number</dt><dd>{data.invoiceNumber}</dd>
            <dt>Issued</dt><dd>{data.issued}</dd>
            <dt>Due</dt><dd>{data.due}</dd>
          </dl>
        </div>
      </header>

      {showParties ? (
        <section className={styles.parties}>
          <div>
            <h3>Billed to</h3>
            <p><b>{data.clientName}</b><MultiLine text={data.clientAddress} /></p>
          </div>
          <div>
            <h3>From</h3>
            <p><b>{data.senderName}</b><MultiLine text={data.senderAddress} /></p>
          </div>
        </section>
      ) : (
        <div className={styles.continuedGap} />
      )}

      {items.length > 0 || !showSummary ? (
        <table className={styles.items}>
          <thead>
            <tr>
              <th>Description</th>
              <th className={styles.number}>Qty</th>
              <th className={styles.number}>Rate</th>
              <th className={styles.number}>Amount</th>
            </tr>
          </thead>
          <tbody data-gallery-body="true">
            {items.map((item) => (
              <tr key={item.id} data-gallery-row="true">
                <td>{item.description}{item.detail ? <small>{item.detail}</small> : null}</td>
                <td className={styles.number}>{item.quantity}</td>
                <td className={styles.number}>{item.rate}</td>
                <td className={styles.number}>{item.amount}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}

      {showSummary ? (
        <>
          <section className={styles.totals}>
            {data.totals.map((row) => (
              <div key={row.label}><span>{row.label}</span><span>{row.value}</span></div>
            ))}
            <div className={styles.due}><span>Total due</span><span>{data.totalDue}</span></div>
          </section>

          <footer className={styles.invoiceFooter}>
            <div>
              <h3>Payment terms</h3>
              <p>{data.terms || "—"}</p>
            </div>
            <div>
              <h3>Thank you</h3>
              <p>{data.notes || "We appreciate your business."}</p>
            </div>
          </footer>
        </>
      ) : null}
    </article>
  );
}

/** The full single-page gallery invoice (used by gallery thumbnails). */
export function GalleryInvoiceSheet({
  data = SAMPLE_DATA,
  style,
  ...theme
}: GalleryTheme & { data?: GalleryInvoiceData; style?: CSSProperties }) {
  return (
    <GalleryPage
      layout={theme.layout}
      data={data}
      items={data.items}
      showParties
      showSummary
      className={`${styles.invoice} ${styles[theme.layout]}`}
      style={themeStyle(theme, style)}
    />
  );
}

/** Split item indexes into A4 pages using measured heights. */
function paginate(
  rowHeights: number[],
  firstTop: number,
  continuedTop: number,
  summaryHeight: number,
  bottomSpace: number,
): number[][] {
  const limit = A4_PAGE_HEIGHT - bottomSpace;
  const pages: number[][] = [];
  let current: number[] = [];
  let used = firstTop;

  rowHeights.forEach((height, index) => {
    if (current.length > 0 && used + height > limit) {
      pages.push(current);
      current = [];
      used = continuedTop;
    }
    current.push(index);
    used += height;
  });

  // The last page must also fit the totals and footer; carry rows forward if it does not.
  const carried: number[] = [];
  let pageTop = pages.length === 0 ? firstTop : continuedTop;
  const fits = () =>
    pageTop + current.reduce((sum, index) => sum + rowHeights[index], 0) + summaryHeight <= A4_PAGE_HEIGHT;
  while (current.length > 1 && !fits()) {
    carried.unshift(current.pop()!);
  }
  if (!fits()) {
    pages.push(current);
    current = carried.length > 0 ? carried : [];
    pageTop = continuedTop;
  } else if (carried.length > 0) {
    pages.push(current);
    current = carried;
  }
  pages.push(current);
  return pages;
}

/** Gallery invoice laid out as real A4 pages, sharing the theme on every page. */
export function GalleryInvoicePages({
  data,
  pdfMode = false,
  appearance,
  ...theme
}: GalleryTheme & { data: GalleryInvoiceData; pdfMode?: boolean; appearance?: InvoiceAppearance }) {
  const firstMeasureRef = useRef<HTMLElement | null>(null);
  const continuedMeasureRef = useRef<HTMLElement | null>(null);
  const [pages, setPages] = useState<number[][]>(() => [data.items.map((_, index) => index)]);
  const [fontTick, setFontTick] = useState(0);

  useEffect(() => {
    let active = true;
    const remeasure = () => {
      if (active) setFontTick((tick) => tick + 1);
    };
    document.fonts?.ready.then(remeasure);
    // A newly picked font changes row heights once it finishes loading.
    document.fonts?.addEventListener("loadingdone", remeasure);
    return () => {
      active = false;
      document.fonts?.removeEventListener("loadingdone", remeasure);
    };
  }, []);

  useLayoutEffect(() => {
    const first = firstMeasureRef.current;
    const continued = continuedMeasureRef.current;
    if (!first || !continued) return;

    const firstRect = first.getBoundingClientRect();
    const scale = firstRect.width / 794 || 1;
    const relative = (value: number, origin: number) => (value - origin) / scale;

    const firstBody = first.querySelector("[data-gallery-body]");
    const continuedBody = continued.querySelector("[data-gallery-body]");
    if (!firstBody || !continuedBody) return;
    const firstBodyRect = firstBody.getBoundingClientRect();
    const rows = Array.from(first.querySelectorAll<HTMLElement>("[data-gallery-row]"));
    const rowHeights = rows.map((row) => row.getBoundingClientRect().height / scale);
    const firstTop = relative(firstBodyRect.top, firstRect.top);
    const continuedTop = relative(
      continuedBody.getBoundingClientRect().top,
      continued.getBoundingClientRect().top,
    );
    // The footer is pinned to the page foot, so it is not in the measured flow: reserve its room for fixed layouts.
    const summaryHeight =
      relative(firstRect.bottom, firstBodyRect.bottom) + (isFixedGalleryLayout(theme.layout) ? 124 : 0);
    const paddingBottom = parseFloat(getComputedStyle(first).paddingBottom) || 0;
    const bottomSpace = Math.max(paddingBottom, 44);

    const next = paginate(rowHeights, firstTop, continuedTop, summaryHeight, bottomSpace);
    setPages((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  });

  // Fixed-palette layouts keep their own colours, so per-invoice colour choices do not apply to them.
  const fixedLayout = isFixedGalleryLayout(theme.layout);
  const extraClasses = fixedLayout ? "" : appearanceClasses(appearance);
  const pageClass = `${styles.invoice} ${styles[theme.layout]} ${styles.page}${pdfMode ? "" : ` ${styles.screenPage}`}${extraClasses}`;
  const measureClass = `${styles.invoice} ${styles[theme.layout]} ${styles.measure}${extraClasses}`;
  const style = themeStyle(theme, fixedLayout ? undefined : appearanceStyle(appearance));
  void fontTick;

  return (
    <>
      <div className={styles.measureBox} aria-hidden="true">
        <GalleryPage
          layout={theme.layout}
          data={data}
          items={data.items}
          showParties
          showSummary
          className={measureClass}
          style={style}
          pageRef={(element) => {
            firstMeasureRef.current = element;
          }}
        />
        <GalleryPage
          layout={theme.layout}
          data={data}
          items={[]}
          showParties={false}
          showSummary={false}
          className={measureClass}
          style={style}
          pageRef={(element) => {
            continuedMeasureRef.current = element;
          }}
        />
      </div>
      {pages.map((indexes, pageIndex) => (
        <GalleryPage
          key={pageIndex}
          layout={theme.layout}
          data={data}
          items={indexes.map((index) => data.items[index]).filter(Boolean)}
          startIndex={indexes[0] ?? 0}
          showParties={pageIndex === 0}
          showSummary={pageIndex === pages.length - 1}
          className={pageClass}
          style={style}
        />
      ))}
    </>
  );
}

export default function GalleryInvoicePreview({
  layout,
  primaryColor,
  secondaryColor,
  fontFamily,
  decorative = false,
  paged = false,
  fit = false,
  data,
}: GalleryInvoicePreviewProps) {
  const [windowHeight, setWindowHeight] = useState(900);
  useLayoutEffect(() => {
    if (!fit) return;
    const update = () => setWindowHeight(window.innerHeight);
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [fit]);
  const viewportRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);
  const [contentHeight, setContentHeight] = useState(1123);

  useEffect(() => {
    const inner = innerRef.current;
    if (!paged || !inner) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setContentHeight(entry.target.scrollHeight || 1123);
    });
    observer.observe(inner);
    return () => observer.disconnect();
  }, [paged]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const observer = new ResizeObserver(([entry]) => {
      if (entry) setScale(entry.contentRect.width / 794);
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  // Stay invisible until the width, fonts and page split have settled, so a refresh does not show the layout jumping.
  const [ready, setReady] = useState(false);
  const measured = scale > 0;
  useEffect(() => {
    if (!paged || !measured) return;
    let alive = true;
    Promise.resolve(document.fonts?.ready).then(() => {
      requestAnimationFrame(() => requestAnimationFrame(() => alive && setReady(true)));
    });
    return () => {
      alive = false;
    };
  }, [paged, measured]);

  if (paged && data) {
    const maxHeight = Math.max(360, windowHeight - 310);
    const baseScale = measured ? scale : maxHeight / 1123;
    const pageScale = fit ? Math.min(baseScale, maxHeight / 1123) : baseScale;
    const fullHeight = contentHeight * pageScale;
    return (
      <div ref={viewportRef} className={styles.pagedViewport}>
        <div
          className={styles.pagedFrame}
          style={{
            width: 794 * pageScale,
            height: fit ? Math.min(fullHeight, maxHeight) : fullHeight,
            overflowY: fit && fullHeight > maxHeight ? "auto" : "hidden",
          }}
        >
          {ready ? null : (
            <div className={styles.pagedSkeleton} aria-hidden="true">
              <span style={{ width: "46%" }} />
              <span style={{ width: "72%" }} />
              <span style={{ width: "58%" }} />
              <span style={{ width: "66%" }} />
            </div>
          )}
          <div style={{ position: "relative", height: fullHeight, opacity: ready ? 1 : 0, transition: "opacity 0.3s ease" }}>
            <div ref={innerRef} className={styles.pagedInner} style={{ transform: `scale(${pageScale})` }}>
              <GalleryInvoicePages
                layout={layout}
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                fontFamily={fontFamily}
                data={data}
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={viewportRef}
      className={styles.viewport}
      aria-hidden={decorative || undefined}
    >
      <GalleryInvoiceSheet
        layout={layout}
        primaryColor={primaryColor}
        secondaryColor={secondaryColor}
        fontFamily={fontFamily}
        data={data}
        style={{ transform: `scale(${scale})` }}
      />
    </div>
  );
}
