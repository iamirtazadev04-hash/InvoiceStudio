"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { motion } from "motion/react";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";
import {
  revealItemVariants,
  staggerVariants,
} from "../../animations/variants/landing";
import { DEFAULT_GALLERY_TEMPLATE_ID } from "../../lib/invoice/galleryTemplates";

type ActiveField =
  | "client"
  | "service"
  | "amount"
  | "color"
  | "export"
  | "font"
  | "send"
  | "sendTab"
  | "sendBtn"
  | null;

type SendChannel = "email" | "whatsapp";

interface DemoPreset {
  client: string;
  service: string;
  amount: number;
  // Each loop changes a different thing; null means "leave it alone".
  nextColorIndex: number | null;
  nextFontIndex: number | null;
  invoiceNo: string;
}

const ACCENT_COLORS = [
  { name: "Bronze Gold", hex: "#b69b73", soft: "rgba(182, 155, 115, 0.16)" },
  { name: "Cobalt", hex: "#2563eb", soft: "rgba(37, 99, 235, 0.12)" },
  { name: "Emerald", hex: "#15803d", soft: "rgba(21, 128, 61, 0.12)" },
  { name: "Obsidian", hex: "#1c1917", soft: "rgba(28, 25, 23, 0.1)" },
  { name: "Terracotta", hex: "#c2410c", soft: "rgba(194, 65, 12, 0.12)" },
] as const;

const FONT_OPTIONS = [
  { name: "Modern", family: "Arial, Helvetica, sans-serif" },
  { name: "Classic", family: "Georgia, 'Times New Roman', serif" },
  { name: "Mono", family: "'Courier New', Consolas, monospace" },
] as const;

const DEMO_PRESETS: DemoPreset[] = [
  {
    client: "Acme Studio LLC",
    service: "Brand Identity & UI",
    amount: 1250,
    nextColorIndex: 1,
    nextFontIndex: null,
    invoiceNo: "INV-042",
  },
  {
    client: "Northstar Labs",
    service: "Product Design Sprint",
    amount: 1800,
    nextColorIndex: null,
    nextFontIndex: 1,
    invoiceNo: "INV-043",
  },
  {
    client: "Willow & Co",
    service: "Website Redesign",
    amount: 2400,
    nextColorIndex: 4,
    nextFontIndex: 2,
    invoiceNo: "INV-044",
  },
];

type CursorTarget = Exclude<ActiveField, null>;

function formatUsd(value: number) {
  return `$${value.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function InvoiceBuilderShowcase() {
  const reduceMotion = useReducedMotionPreference();
  const sectionRef = useRef<HTMLElement>(null);
  const [inView, setInView] = useState(false);

  // Deterministic initial state so SSR and initial hydration always match.
  const [fontIndex, setFontIndex] = useState(0);
  const [colorIndex, setColorIndex] = useState(0);
  const [clientText, setClientText] = useState(DEMO_PRESETS[0].client);
  const [serviceText, setServiceText] = useState(DEMO_PRESETS[0].service);
  const [amountText, setAmountText] = useState(String(DEMO_PRESETS[0].amount));
  const [invoiceNo, setInvoiceNo] = useState(DEMO_PRESETS[0].invoiceNo);
  const [activeField, setActiveField] = useState<ActiveField>("client");
  const [cursorClicking, setCursorClicking] = useState(false);
  const [cursorTarget, setCursorTarget] = useState<CursorTarget>("client");
  const [cursorPos, setCursorPos] = useState<{ x: number; y: number } | null>(
    null,
  );
  const sidebarRef = useRef<HTMLDivElement>(null);
  const targetRefs = useRef<Partial<Record<CursorTarget, HTMLElement | null>>>(
    {},
  );
  const setTargetRef = (key: CursorTarget) => (el: HTMLElement | null) => {
    targetRefs.current[key] = el;
  };
  const [exportSuccess, setExportSuccess] = useState(false);
  const [sendChannel, setSendChannel] = useState<SendChannel | null>(null);
  const [sendDone, setSendDone] = useState(false);
  const [demoNext, setDemoNext] = useState<{
    color: number | null;
    font: number | null;
  }>({
    color: DEMO_PRESETS[0].nextColorIndex,
    font: DEMO_PRESETS[0].nextFontIndex,
  });

  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { threshold: 0.2 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const update = () => {
      const sidebar = sidebarRef.current;
      const el = targetRefs.current[cursorTarget];
      if (!sidebar || !el) return;
      const s = sidebar.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      const isInput =
        cursorTarget === "client" ||
        cursorTarget === "service" ||
        cursorTarget === "amount";
      setCursorPos({
        x:
          r.left -
          s.left +
          (isInput ? Math.min(r.width * 0.6, 120) : r.width / 2),
        y: r.top - s.top + r.height / 2,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [cursorTarget, reduceMotion]);

  useEffect(() => {
    if (reduceMotion) {
      const preset = DEMO_PRESETS[0];
      setFontIndex(0);
      setColorIndex(0);
      setClientText(preset.client);
      setServiceText(preset.service);
      setAmountText(String(preset.amount));
      setInvoiceNo(preset.invoiceNo);
      setActiveField(null);
      setCursorClicking(false);
      setExportSuccess(false);
      setSendChannel(null);
      return;
    }

    if (!inView) return;

    let cancelled = false;
    const timers: number[] = [];

    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const id = window.setTimeout(resolve, ms);
        timers.push(id);
      });

    const typeString = async (
      fullText: string,
      setter: (val: string) => void,
      charDelay = 52,
    ) => {
      setter("");
      for (let i = 1; i <= fullText.length; i++) {
        if (cancelled) return;
        setter(fullText.slice(0, i));
        await wait(charDelay);
      }
    };

    const runCycle = async () => {
      let presetIdx = 0;
      while (!cancelled) {
        const preset = DEMO_PRESETS[presetIdx % DEMO_PRESETS.length];
        presetIdx++;

        setExportSuccess(false);
        setSendChannel(null);
        setSendDone(false);
        setDemoNext({
          color: preset.nextColorIndex,
          font: preset.nextFontIndex,
        });
        setFontIndex(0);
        setColorIndex(0);
        setInvoiceNo(preset.invoiceNo);
        setClientText("");
        setServiceText("");
        setAmountText("");

        setActiveField(null);
        setCursorTarget("client");
        await wait(700);
        if (cancelled) return;
        setCursorClicking(true);
        await wait(160);
        setActiveField("client");
        setCursorClicking(false);
        await typeString(preset.client, setClientText, 50);
        if (cancelled) return;

        await wait(240);
        setActiveField(null);
        setCursorTarget("service");
        await wait(560);
        if (cancelled) return;
        setCursorClicking(true);
        await wait(160);
        setActiveField("service");
        setCursorClicking(false);
        await typeString(preset.service, setServiceText, 44);
        if (cancelled) return;

        await wait(240);
        setActiveField(null);
        setCursorTarget("amount");
        await wait(560);
        if (cancelled) return;
        setCursorClicking(true);
        await wait(160);
        setActiveField("amount");
        setCursorClicking(false);
        await typeString(String(preset.amount), setAmountText, 75);
        if (cancelled) return;

        await wait(320);
        setActiveField(null);

        if (preset.nextFontIndex !== null) {
          setCursorTarget("font");
          await wait(560);
          if (cancelled) return;
          setCursorClicking(true);
          setFontIndex(preset.nextFontIndex);
          await wait(160);
          setCursorClicking(false);
          await wait(420);
        }

        if (preset.nextColorIndex !== null) {
          setCursorTarget("color");
          await wait(560);
          if (cancelled) return;
          setCursorClicking(true);
          setColorIndex(preset.nextColorIndex);
          await wait(160);
          setCursorClicking(false);
          await wait(420);
        }

        setCursorTarget("export");
        await wait(560);
        if (cancelled) return;
        setCursorClicking(true);
        await wait(160);
        setCursorClicking(false);
        setActiveField("export");
        setExportSuccess(true);

        // Send flow: open the modal on Email, switch to WhatsApp, send.
        await wait(900);
        setActiveField(null);
        setCursorTarget("send");
        await wait(560);
        if (cancelled) return;
        setCursorClicking(true);
        await wait(160);
        setCursorClicking(false);
        setSendChannel("email");

        await wait(1500);
        setCursorTarget("sendTab");
        await wait(560);
        if (cancelled) return;
        setCursorClicking(true);
        await wait(160);
        setCursorClicking(false);
        setSendChannel("whatsapp");

        await wait(1400);
        setCursorTarget("sendBtn");
        await wait(560);
        if (cancelled) return;
        setCursorClicking(true);
        await wait(160);
        setCursorClicking(false);
        setSendDone(true);

        await wait(1300);
        setSendChannel(null);
        await wait(1400);
      }
    };

    runCycle();

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, [inView, reduceMotion]);

  const parsedAmount = Number(amountText.replace(/[^0-9.]/g, "")) || 0;
  const taxAmount = parsedAmount * 0.1;
  const totalAmount = parsedAmount + taxAmount;
  const activeColor = ACCENT_COLORS[colorIndex];

  return (
    <section
      ref={sectionRef}
      className="builder-section"
      id="how-it-works"
      aria-labelledby="builder-showcase-title"
    >
      <motion.div
        className="builder-copy"
        initial={reduceMotion ? false : "hidden"}
        whileInView="visible"
        viewport={{ once: true, amount: 0.25 }}
        variants={staggerVariants}
      >
        <motion.span className="builder-eyebrow" variants={revealItemVariants}>
          No Signup Needed
        </motion.span>
        <motion.h2 id="builder-showcase-title" variants={revealItemVariants}>
          Free <span className="gold">Invoice</span>
          <br />
          <span className="gold">Creator</span> &amp; Live
          <br />
          Builder
        </motion.h2>
        <motion.p variants={revealItemVariants}>
          Invoice XD brings your client details, line items, and brand styling
          together. Choose a template, watch totals calculate live as you type,
          then export a clean PDF or send straight to your client.
        </motion.p>
        <motion.div variants={revealItemVariants}>
          <a
            className="button-gold builder-cta button-arrow"
            href={`/templates/${DEFAULT_GALLERY_TEMPLATE_ID}`}
          >
            <span>Create Your Free Invoice</span>
            <img
              className="builder-cta-arrow"
              src="/figma/arrow-button.svg"
              width="22"
              height="22"
              alt=""
            />
          </a>
        </motion.div>
      </motion.div>

      <motion.div
        className="builder-mockup-stage"
        initial={reduceMotion ? false : "hidden"}
        whileInView="visible"
        viewport={{ once: true, amount: 0.2 }}
        variants={revealItemVariants}
        aria-hidden="true"
      >
        <div className="builder-badge builder-badge-top">
          <span className="builder-badge-icon builder-badge-icon-check">
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2.2">
              <path d="M5 10.5l3.2 3.2L15 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <span>
            <strong>TAX &amp; PDF VALIDATED</strong>
            <small>Auto-calculated A4 layout</small>
          </span>
        </div>

        <div className="builder-browser">
          <div className="builder-browser-bar">
            <div className="builder-traffic-lights">
              <span />
              <span />
              <span />
            </div>
            <div className="builder-url-pill">
              <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4">
                <circle cx="8" cy="8" r="6" />
                <path d="M2.5 8h11M8 2a9 9 0 0 1 0 12M8 2a9 9 0 0 0 0 12" />
              </svg>
              <span>www.invoicexd.com</span>
            </div>
          </div>

          <div className="builder-workspace">
            <div className="builder-sidebar" ref={sidebarRef}>
              <span className="builder-field-group-label">INVOICE DETAILS</span>

              <div
                ref={setTargetRef("client")}
                className={`builder-input-box${
                  activeField === "client" ? " is-focused" : ""
                }`}
              >
                <span className="builder-input-text">
                  {clientText || "Client name"}
                </span>
                {activeField === "client" && !reduceMotion && (
                  <span className="builder-caret" />
                )}
              </div>

              <div
                ref={setTargetRef("service")}
                className={`builder-input-box${
                  activeField === "service" ? " is-focused" : ""
                }`}
              >
                <span className="builder-input-text">
                  {serviceText || "Service description"}
                </span>
                {activeField === "service" && !reduceMotion && (
                  <span className="builder-caret" />
                )}
              </div>

              <div
                ref={setTargetRef("amount")}
                className={`builder-input-box${
                  activeField === "amount" ? " is-focused" : ""
                }`}
              >
                <span className="builder-input-text">
                  {amountText ? `$${amountText}` : "Amount"}
                </span>
                {activeField === "amount" && !reduceMotion && (
                  <span className="builder-caret" />
                )}
              </div>

              <span className="builder-field-group-label">FONT</span>
              <div className="builder-font-row">
                {FONT_OPTIONS.map((font, idx) => (
                  <span
                    key={font.name}
                    ref={idx === demoNext.font ? setTargetRef("font") : undefined}
                    className={`builder-font-chip${
                      fontIndex === idx ? " is-selected" : ""
                    }`}
                    style={{ fontFamily: font.family }}
                  >
                    Aa
                  </span>
                ))}
              </div>

              <span className="builder-field-group-label">BRAND COLOR</span>
              <div className="builder-swatches">
                {ACCENT_COLORS.map((swatch, idx) => (
                  <span
                    key={swatch.name}
                    ref={
                      idx === demoNext.color
                        ? setTargetRef("color")
                        : undefined
                    }
                    className={`builder-swatch${
                      colorIndex === idx ? " is-selected" : ""
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>

              <div
                ref={setTargetRef("export")}
                className={`builder-export-btn${
                  exportSuccess ? " is-exported" : ""
                }`}
              >
                <span>{exportSuccess ? "✓ Draft saved" : "Save draft"}</span>
              </div>

              {!reduceMotion && cursorPos && (
                <div
                  className={`builder-cursor${cursorClicking ? " is-clicking" : ""}`}
                  style={{
                    left: `${cursorPos.x}px`,
                    top: `${cursorPos.y}px`,
                  }}
                >
                  <svg viewBox="0 0 20 20" fill="none">
                    <path
                      d="M4.2 2.6L16 10.6l-5.2 1.1-2.5 4.8-4.1-13.9Z"
                      fill="#171615"
                      stroke="#ffffff"
                      strokeWidth="1.5"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
              )}
            </div>

            <div className="builder-preview-pane">
              <div className="builder-preview-head">
                <strong>Live Preview</strong>
                <span>{invoiceNo}</span>
              </div>

              <div
                className="builder-invoice-paper"
                style={
                  {
                    "--builder-accent": activeColor.hex,
                    fontFamily: FONT_OPTIONS[fontIndex].family,
                    "--builder-accent-soft": activeColor.soft,
                  } as CSSProperties
                }
              >
                <div className="builder-paper-hero">
                  <div>
                    <strong className="builder-paper-brand-name">Jackson Studio</strong>
                    <span className="builder-paper-kicker">CREATIVE SERVICES</span>
                    <h3>INVOICE</h3>
                    <span className="builder-paper-number">{invoiceNo}</span>
                  </div>
                  <div className="builder-paper-hero-total">
                    <span>TOTAL DUE</span>
                    <strong>{formatUsd(totalAmount)}</strong>
                  </div>
                </div>
                <div className="builder-paper-dates">
                  <span><small>ISSUED</small>May 01, 2026</span>
                  <span><small>DUE DATE</small>May 15, 2026</span>
                  <span><small>INVOICE NO.</small>{invoiceNo}</span>
                </div>
                <div className="builder-paper-people">
                  <div><small>BILL TO</small><strong>{clientText || "Client Name"}</strong><span>New York, NY</span></div>
                  <div><small>FROM</small><strong>Jackson Studio</strong><span>hello@jackson.studio</span></div>
                </div>
                <div className="builder-paper-table-head"><span>DESCRIPTION</span><span>QTY</span><span>RATE</span><span>AMOUNT</span></div>
                <div className="builder-paper-item"><span><strong>{serviceText || "Service item"}</strong><small>Creative services</small></span><span>1</span><span>{formatUsd(parsedAmount)}</span><strong>{formatUsd(parsedAmount)}</strong></div>
                <div className="builder-paper-item is-extra"><span><strong>Additional design work</strong><small>Production support</small></span><span>1</span><span>$0.00</span><strong>$0.00</strong></div>
                <div className="builder-paper-summary"><span>Subtotal <strong>{formatUsd(parsedAmount)}</strong></span><span>Tax (10%) <strong>{formatUsd(taxAmount)}</strong></span><div>Total Due <strong>{formatUsd(totalAmount)}</strong></div></div>
              </div>

              <div className="builder-preview-foot">
                <span>Ready for PDF download, Email &amp; WhatsApp</span>
                <span className="builder-send-pill" ref={setTargetRef("send")}>
                  Send ›
                </span>
              </div>
            </div>
          </div>

          {sendChannel && (
            <div className="builder-send-overlay">
              <div className="builder-send-modal">
                <strong className="builder-send-title">Send invoice</strong>
                <small>
                  {invoiceNo} · Acme Studio LLC · {formatUsd(totalAmount)}
                </small>
                <div className="builder-send-tabs">
                  <span className={sendChannel === "email" ? "is-active" : ""}>
                    Email
                  </span>
                  <span
                    ref={setTargetRef("sendTab")}
                    className={sendChannel === "whatsapp" ? "is-active" : ""}
                  >
                    WhatsApp
                  </span>
                </div>
                {sendChannel === "email" ? (
                  <>
                    <div className="builder-send-field is-focused">
                      billing@acmestudio.com
                    </div>
                    <div className="builder-send-field">
                      Invoice {invoiceNo} from Jackson Studio
                    </div>
                  </>
                ) : (
                  <>
                    <div className="builder-send-field">+1 415 555 0182</div>
                    <div className="builder-send-bubble">
                      Hi, your invoice <b>{invoiceNo}</b> for{" "}
                      <b>{formatUsd(totalAmount)}</b> is ready.
                    </div>
                  </>
                )}
                <span
                  ref={setTargetRef("sendBtn")}
                  className={`builder-send-btn${sendDone ? " is-sent" : ""}`}
                >
                  {sendDone ? "✓ Sent" : "Send invoice"}
                </span>
              </div>
            </div>
          )}
        </div>

        <div className="builder-badge builder-badge-bottom">
          <span className="builder-badge-icon builder-badge-icon-spark">
            <svg viewBox="0 0 20 20" fill="currentColor">
              <path d="M10 2.2l1.7 4.9 4.9 1.7-4.9 1.7L10 15.4l-1.7-4.9-4.9-1.7 4.9-1.7L10 2.2Z" />
            </svg>
          </span>
          <span>
            <strong>Auto-formatted</strong>
            <small>Print-ready vector PDF</small>
          </span>
        </div>
      </motion.div>
    </section>
  );
}
