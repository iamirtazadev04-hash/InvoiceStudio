"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  revealItemVariants,
  revealVariants,
} from "../../animations/variants/landing";
import { useReducedMotionPreference } from "../../animations/hooks/useReducedMotionPreference";

interface RingTemplateItem {
  id: "executive" | "minimal" | "classic" | "bold" | "studio";
  code: string;
  name: string;
  badge: string;
  description: string;
  typography: string;
  bestFor: string;
  invoiceNo: string;
  client: string;
  total: string;
  surface: string;
  ink: string;
  headerBg: string;
  headerInk: string;
  totalBg: string;
  totalInk: string;
  items: readonly [string, string][];
}

const RING_TEMPLATES: readonly RingTemplateItem[] = [
  {
    id: "executive",
    code: "01",
    name: "The Nevon Executive",
    badge: "ACTIVE TEMPLATE",
    description:
      "Warm ivory ledger with black-and-gold authority, retainer tracking, and structured remittance terms.",
    typography: "Playfair Display + Inter",
    bestFor: "Advisory, Consulting & Agencies",
    invoiceNo: "INV-2026-014",
    client: "Meridian Capital Partners",
    total: "$3,500.00",
    surface: "#ede7dc",
    ink: "#1c1917",
    headerBg: "#1c1917",
    headerInk: "#d6c5a7",
    totalBg: "#d6c5a7",
    totalInk: "#171615",
    items: [
      ["Retainer Advisory", "$2,400.00"],
      ["Financial Audit", "$1,100.00"],
    ],
  },
  {
    id: "minimal",
    code: "02",
    name: "Modern Minimal",
    badge: "POPULAR",
    description:
      "Airy studio layout with coral balance emphasis and zero clutter for fast client approvals.",
    typography: "Inter + IBM Plex Mono",
    bestFor: "Freelancers & Design Studios",
    invoiceNo: "#84",
    client: "Solstice Botanicals",
    total: "$3,500.00",
    surface: "#f5f2ec",
    ink: "#2d2522",
    headerBg: "#f5f2ec",
    headerInk: "#d97757",
    totalBg: "#d97757",
    totalInk: "#ffffff",
    items: [
      ["Design Sprint", "$2,500.00"],
      ["Milestone Delivery", "$1,000.00"],
    ],
  },
  {
    id: "classic",
    code: "03",
    name: "Classic Corporate",
    badge: "BUSINESS",
    description:
      "Deep navy statement of service with clean tabular line items, tax breakdown, and formal bank details.",
    typography: "Archivo + IBM Plex Mono",
    bestFor: "B2B Services & Enterprises",
    invoiceNo: "INV-2026-001",
    client: "Acme Global Corp",
    total: "$2,500.00",
    surface: "#f6f8fb",
    ink: "#0f172a",
    headerBg: "#0b2459",
    headerInk: "#ffffff",
    totalBg: "#0b2459",
    totalInk: "#ffffff",
    items: [
      ["Consulting Services", "$1,000.00"],
      ["System Integration", "$1,500.00"],
    ],
  },
  {
    id: "bold",
    code: "04",
    name: "Bold Agency",
    badge: "HIGH CONTRAST",
    description:
      "Obsidian dark header paired with crisp tabular numbers and deposit deductions for creative sprints.",
    typography: "Archivo Black + Space Mono",
    bestFor: "Product Teams & Brand Shops",
    invoiceNo: "AGY-2026-09",
    client: "Northstar Labs",
    total: "$4,200.00",
    surface: "#ffffff",
    ink: "#171615",
    headerBg: "#171615",
    headerInk: "#ffffff",
    totalBg: "#171615",
    totalInk: "#d6c5a7",
    items: [
      ["Product UI System", "$3,000.00"],
      ["Motion Prototype", "$1,200.00"],
    ],
  },
  {
    id: "studio",
    code: "05",
    name: "Creative Studio",
    badge: "EDITORIAL",
    description:
      "Balanced milestone & shipping layout with warm sand accents and clear delivery notes.",
    typography: "Aclonica + Archivo",
    bestFor: "Multi-Phase Client Projects",
    invoiceNo: "STU-2026-31",
    client: "Atelier Vance Ltd.",
    total: "$2,850.00",
    surface: "#faf6ee",
    ink: "#26231f",
    headerBg: "#2b2620",
    headerInk: "#dfc79d",
    totalBg: "#dfc79d",
    totalInk: "#1c1917",
    items: [
      ["Identity Direction", "$1,950.00"],
      ["Print Production", "$900.00"],
    ],
  },
];

const RING_COUNT = RING_TEMPLATES.length;
const STEP_DEG = 360 / RING_COUNT;
const RING_RADIUS = 235;

function normalizeIndex(angle: number) {
  const raw = Math.round(-angle / STEP_DEG);
  return ((raw % RING_COUNT) + RING_COUNT) % RING_COUNT;
}

function shortestAngleTarget(current: number, index: number) {
  const base = -index * STEP_DEG;
  const delta = ((((base - current) % 360) + 540) % 360) - 180;
  return current + delta;
}

export default function TemplateGallery() {
  const reduceMotion = useReducedMotionPreference();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [zoom, setZoom] = useState(1);

  const ringRef = useRef<HTMLDivElement>(null);
  const angleRef = useRef(0);
  const targetAngleRef = useRef<number | null>(null);
  const tiltXRef = useRef(-7);
  const zoomRef = useRef(1);
  const activeIdxRef = useRef(0);

  const dragRef = useRef<{
    startX: number;
    startY: number;
    baseAngle: number;
    baseTiltX: number;
    moved: boolean;
  } | null>(null);

  const applyTransform = useCallback(() => {
    const el = ringRef.current;
    if (!el) return;
    el.style.transform = `scale(calc(${zoomRef.current} * var(--ring-scale, 1))) rotateX(${tiltXRef.current.toFixed(2)}deg) rotateY(${angleRef.current.toFixed(2)}deg)`;
  }, []);

  useEffect(() => {
    zoomRef.current = zoom;
    applyTransform();
  }, [zoom, applyTransform]);

  useEffect(() => {
    applyTransform();
    if (reduceMotion) return;

    let rafId = 0;
    let lastTime = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      if (targetAngleRef.current !== null) {
        const diff = targetAngleRef.current - angleRef.current;
        if (Math.abs(diff) < 0.15) {
          angleRef.current = targetAngleRef.current;
          targetAngleRef.current = null;
        } else {
          angleRef.current += diff * Math.min(1, dt * 8.5);
        }
        applyTransform();
      } else if (!isPaused && !isHovered && !isDragging) {
        angleRef.current -= dt * 14;
        applyTransform();
      }

      const nearest = normalizeIndex(angleRef.current);
      if (nearest !== activeIdxRef.current) {
        activeIdxRef.current = nearest;
        setActiveIndex(nearest);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [reduceMotion, isPaused, isHovered, isDragging, applyTransform]);

  const focusTemplate = useCallback(
    (index: number) => {
      activeIdxRef.current = index;
      setActiveIndex(index);
      const target = shortestAngleTarget(angleRef.current, index);
      if (reduceMotion) {
        angleRef.current = target;
        targetAngleRef.current = null;
        applyTransform();
      } else {
        targetAngleRef.current = target;
      }
    },
    [reduceMotion, applyTransform],
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    targetAngleRef.current = null;
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseAngle: angleRef.current,
      baseTiltX: tiltXRef.current,
      moved: false,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) > 5) {
      d.moved = true;
      setIsDragging(true);
      e.currentTarget.setPointerCapture(e.pointerId);
    }
    if (!d.moved) return;

    angleRef.current = d.baseAngle + dx * 0.35;
    tiltXRef.current = Math.max(-18, Math.min(8, d.baseTiltX - dy * 0.12));
    applyTransform();

    const nearest = normalizeIndex(angleRef.current);
    if (nearest !== activeIdxRef.current) {
      activeIdxRef.current = nearest;
      setActiveIndex(nearest);
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.moved && e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    dragRef.current = null;
    setIsDragging(false);
  };

  const handleWheel = useCallback((e: React.WheelEvent<HTMLDivElement>) => {
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    setZoom((z) =>
      Number(Math.max(0.8, Math.min(1.25, z - e.deltaY * 0.002)).toFixed(2)),
    );
  }, []);

  const adjustZoom = (delta: number) => {
    setZoom((z) =>
      Number(Math.max(0.8, Math.min(1.25, z + delta)).toFixed(2)),
    );
  };

  const resetView = () => {
    tiltXRef.current = -7;
    setZoom(1);
    setIsPaused(false);
    focusTemplate(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      focusTemplate((activeIdxRef.current + 1) % RING_COUNT);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      focusTemplate((activeIdxRef.current - 1 + RING_COUNT) % RING_COUNT);
    }
  };

  const activeTemplate = RING_TEMPLATES[activeIndex] ?? RING_TEMPLATES[0];

  return (
    <motion.section
      className="templates-section"
      id="template-gallery"
      initial={reduceMotion ? false : "hidden"}
      whileInView="visible"
      viewport={{ once: true, amount: 0.18 }}
      variants={revealVariants}
    >
      <motion.header className="templates-heading" variants={revealItemVariants}>
        <h2>
          Template Gallery <span>Showcase</span>
        </h2>
        <p>
          Interactive 3D invoice ring — drag to spin, click any template to
          rotate it forward, or zoom to inspect.
        </p>
      </motion.header>

      <motion.div
        className="templates-ring-layout"
        variants={revealItemVariants}
      >
        <div
          className={`templates-ring-stage${isDragging ? " is-dragging" : ""}`}
          tabIndex={0}
          role="region"
          aria-label="Interactive 3D invoice template ring"
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onWheel={handleWheel}
          onKeyDown={handleKeyDown}
        >
          <div className="templates-ring-controls">
            <button
              type="button"
              onClick={() => setIsPaused((p) => !p)}
              aria-label={isPaused ? "Resume ring rotation" : "Pause ring rotation"}
            >
              {isPaused ? "Play" : "Pause"}
            </button>
            <button
              type="button"
              onClick={() => adjustZoom(-0.1)}
              aria-label="Zoom out 3D ring"
            >
              −
            </button>
            <span className="templates-zoom-readout">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => adjustZoom(0.1)}
              aria-label="Zoom in 3D ring"
            >
              +
            </button>
            <button
              type="button"
              className="templates-reset-btn"
              onClick={resetView}
            >
              Reset
            </button>
          </div>

          <div className="templates-ring-viewport">
            <div ref={ringRef} className="templates-ring-carousel">
              <div className="templates-ring-track" aria-hidden="true" />
              {RING_TEMPLATES.map((tpl, idx) => {
                const isActive = idx === activeIndex;
                const itemAngle = idx * STEP_DEG;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    className={`ring-invoice-card${isActive ? " is-active" : ""}`}
                    style={{
                      transform: `rotateY(${itemAngle}deg) translateZ(${RING_RADIUS}px)`,
                    }}
                    onClick={() => {
                      if (!dragRef.current?.moved) focusTemplate(idx);
                    }}
                    aria-pressed={isActive}
                    aria-label={`Rotate ring to ${tpl.name}`}
                  >
                    <span
                      className="ring-card-front"
                      style={{
                        backgroundColor: tpl.surface,
                        color: tpl.ink,
                      }}
                    >
                      <span
                        className="ring-card-head"
                        style={{
                          backgroundColor: tpl.headerBg,
                          color: tpl.headerInk,
                          borderBottom:
                            tpl.headerBg === tpl.surface
                              ? "1px solid rgba(28, 25, 23, 0.12)"
                              : "none",
                        }}
                      >
                        <span className="ring-card-brand">{tpl.name}</span>
                        <span className="ring-card-num">{tpl.invoiceNo}</span>
                      </span>

                      <span className="ring-card-body">
                        <span className="ring-card-meta">
                          <span>BILLED TO</span>
                          <strong>{tpl.client}</strong>
                        </span>

                        <span className="ring-card-lines">
                          <span className="ring-card-line is-head">
                            <span>ITEM</span>
                            <span>AMOUNT</span>
                          </span>
                          {tpl.items.map(([label, amount]) => (
                            <span className="ring-card-line" key={label}>
                              <span>{label}</span>
                              <strong>{amount}</strong>
                            </span>
                          ))}
                        </span>

                        <span
                          className="ring-card-total"
                          style={{
                            backgroundColor: tpl.totalBg,
                            color: tpl.totalInk,
                          }}
                        >
                          <span>Total Due</span>
                          <strong>{tpl.total}</strong>
                        </span>
                      </span>
                    </span>

                    <span className="ring-card-back" aria-hidden="true">
                      <span className="ring-card-back-code">{tpl.code}</span>
                      <span className="ring-card-back-name">{tpl.name}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="templates-ring-hint" aria-hidden="true">
            Drag to spin · Click card to center · + / − to zoom
          </div>
        </div>

        <aside className="templates-ring-inspector" aria-live="polite">
          <div className="templates-inspector-head">
            <span className="templates-inspector-badge">
              {activeTemplate.badge}
            </span>
            <span className="templates-inspector-count">
              {activeTemplate.code} / 0{RING_COUNT}
            </span>
          </div>

          <h3>{activeTemplate.name}</h3>
          <p className="templates-inspector-desc">
            {activeTemplate.description}
          </p>

          <dl className="templates-inspector-specs">
            <div>
              <dt>Typography</dt>
              <dd>{activeTemplate.typography}</dd>
            </div>
            <div>
              <dt>Best for</dt>
              <dd>{activeTemplate.bestFor}</dd>
            </div>
            <div>
              <dt>Sample Total</dt>
              <dd>{activeTemplate.total}</dd>
            </div>
          </dl>

          <div
            className="templates-picker-list"
            role="tablist"
            aria-label="Select invoice template"
          >
            {RING_TEMPLATES.map((tpl, idx) => (
              <button
                key={tpl.id}
                type="button"
                role="tab"
                aria-selected={idx === activeIndex}
                className={`templates-picker-pill${
                  idx === activeIndex ? " is-active" : ""
                }`}
                onClick={() => focusTemplate(idx)}
              >
                <span>{tpl.code}</span>
                <strong>{tpl.name}</strong>
              </button>
            ))}
          </div>

          <div className="templates-inspector-actions">
            <Link
              className="button-gold templates-cta-primary button-arrow"
              href={`/create?template=${activeTemplate.id}`}
            >
              <span>Use This Template</span>
              <img
                src="/figma/arrow-button.svg"
                width="20"
                height="20"
                alt=""
              />
            </Link>
            <Link className="templates-cta-secondary" href="/templates">
              Browse All
            </Link>
          </div>
        </aside>
      </motion.div>
    </motion.section>
  );
}
