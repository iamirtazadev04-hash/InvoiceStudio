"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";

/**
 * 3D card carousel, laid out horizontally.
 *
 * The motion is the same wheel as the original vertical version: the centre card faces you, the next cards
 * swing away on a hinge, flip to show their backs, and fall back into the stack. Here the wheel turns on the
 * vertical axis instead, so the cards travel left and right. Cards are real invoice templates.
 *
 * The page keeps its normal scroll: only a horizontal swipe, a drag, the arrows or the arrow keys turn it.
 */

export interface TemplateCard {
  id: string;
  name: string;
  category: string;
  /** Short colour name, shown on the back of the card. */
  color: string;
  primary: string;
  secondary: string;
  /** The face of the card: a live template preview that fills the card's width. */
  front: React.ReactNode;
}

export interface TemplateCardCarouselProps {
  cards: TemplateCard[];
  /** Where the centre card leads when it is clicked. */
  href?: string;
  className?: string;
}

const ASPECT = 1123 / 794; // A4 portrait
const PERSPECTIVE = 1350;
const GAP = 36;
const PEEK = -55;
const THICKNESS = [-1.47, -0.73, 0, 0.73, 1.47];

const mod = (n: number, m: number) => ((n % m) + m) % m;

export default function TemplateCardCarousel({ cards, href = "/templates", className = "" }: TemplateCardCarouselProps) {
  const count = cards.length;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const frameId = useRef(0);

  const progress = useRef(0);
  const target = useRef(0);
  const lastInput = useRef(0);
  const dragging = useRef(false);
  const dragMoved = useRef(0);
  const lastX = useRef(0);
  const visible = useRef(true);
  const reduced = useRef(false);
  const mouse = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  const [metrics, setMetrics] = useState({ cardW: 300, cardH: Math.round(300 * ASPECT), w: 1200 });
  const [active, setActive] = useState(0);

  // ---- size ---------------------------------------------------------------------------------
  useEffect(() => {
    const measure = () => {
      const el = containerRef.current;
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      // The centre card is pulled towards you (translateZ 400), so it is drawn about 1.42x larger than this size.
      let cardH = Math.round(h * 0.5);
      let cardW = Math.round(cardH / ASPECT);
      const maxW = Math.round(w * 0.46);
      if (cardW > maxW) {
        cardW = maxW;
        cardH = Math.round(cardW * ASPECT);
      }
      setMetrics({ cardW, cardH, w });
    };
    measure();
    const ro = new ResizeObserver(measure);
    if (containerRef.current) ro.observe(containerRef.current);
    return () => ro.disconnect();
  }, []);

  // ---- only animate while on screen ------------------------------------------------------------
  useEffect(() => {
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([entry]) => (visible.current = entry.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // ---- input: horizontal swipe, drag, keys ------------------------------------------------------
  const nudge = useCallback((steps: number) => {
    target.current = Math.round(target.current) + steps;
    lastInput.current = performance.now();
  }, []);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      // Vertical wheel keeps scrolling the page; only a sideways swipe (or shift + wheel) turns the cards.
      const sideways = Math.abs(e.deltaX) > Math.abs(e.deltaY) || e.shiftKey;
      if (!sideways) return;
      e.preventDefault();
      let delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (e.deltaMode === 1) delta *= 32;
      else if (e.deltaMode === 2) delta *= window.innerWidth;
      target.current += delta * 0.0018;
      lastInput.current = performance.now();
    };

    const onMove = (e: MouseEvent) => {
      const r = el.getBoundingClientRect();
      mouse.current.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      mouse.current.ty = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height) * 2 - 1));
    };
    const onLeave = () => {
      mouse.current.tx = 0;
      mouse.current.ty = 0;
    };

    // Scrolling the page turns the cards too: the page still scrolls normally, and while the gallery is on
    // screen every bit of scroll nudges the cards along, then they settle on the nearest one.
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const dy = y - lastY;
      lastY = y;
      if (!visible.current || reduced.current || dragging.current) return;
      target.current += dy * 0.0035;
      lastInput.current = performance.now();
    };

    el.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("scroll", onScroll, { passive: true });
    el.addEventListener("mousemove", onMove);
    el.addEventListener("mouseleave", onLeave);
    return () => {
      el.removeEventListener("wheel", onWheel);
      window.removeEventListener("scroll", onScroll);
      el.removeEventListener("mousemove", onMove);
      el.removeEventListener("mouseleave", onLeave);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    dragging.current = true;
    dragMoved.current = 0;
    lastX.current = e.clientX;
    lastInput.current = performance.now();
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging.current) return;
    const dx = e.clientX - lastX.current;
    lastX.current = e.clientX;
    dragMoved.current += Math.abs(dx);
    if (dragMoved.current > 6) e.currentTarget.setPointerCapture?.(e.pointerId);
    target.current -= dx / (metrics.cardW + GAP);
    lastInput.current = performance.now();
  };

  const endDrag = () => {
    dragging.current = false;
    lastInput.current = performance.now();
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      nudge(1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      nudge(-1);
    }
  };

  // ---- the wheel -------------------------------------------------------------------------------
  useEffect(() => {
    const { cardW, w } = metrics;

    const render = () => {
      const now = performance.now();
      if (!dragging.current && now - lastInput.current > 180) {
        const nearest = Math.round(target.current);
        target.current += (nearest - target.current) * 0.08;
      }
      if (reduced.current) {
        progress.current = Math.round(target.current);
      } else {
        progress.current += (target.current - progress.current) * 0.1;
      }
      mouse.current.x += (mouse.current.tx - mouse.current.x) * 0.08;
      mouse.current.y += (mouse.current.ty - mouse.current.y) * 0.08;

      const nearestIndex = mod(Math.round(progress.current), count);
      setActive((prev) => (prev === nearestIndex ? prev : nearestIndex));

      for (let i = 0; i < count; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;

        let offset = i - progress.current;
        const half = count / 2;
        while (offset > half) offset -= count;
        while (offset < -half) offset += count;

        const abs = Math.abs(offset);
        const sign = Math.sign(offset);

        if (abs > 3) {
          card.style.visibility = "hidden";
          continue;
        }
        card.style.visibility = "visible";

        let x = 0;
        let z = 0;
        let rot = 0;

        if (abs <= 1) {
          const e = abs * abs * (3 - 2 * abs);
          x = sign * (e * (cardW + GAP));
          z = 400 + e * (220 - 400);
          rot = e * 132;
        } else if (abs <= 2) {
          const t = abs - 1;
          const e = t * t * (3 - 2 * t);
          const xStart = cardW + GAP;
          const zEnd = -60;
          const sEnd = PERSPECTIVE / (PERSPECTIVE - zEnd);
          const xEnd = (w / 2 - PEEK) / sEnd - cardW / 2;
          x = sign * (xStart + e * (xEnd - xStart));
          z = 220 + e * (zEnd - 220);
          rot = 132 + e * (175 - 132);
        } else {
          const t = Math.min(abs - 2, 1);
          const e = t * t * (3 - 2 * t);
          const zStart = -60;
          const zEnd = -250;
          const s2 = PERSPECTIVE / (PERSPECTIVE - zStart);
          const xEnd2 = (w / 2 - PEEK) / s2 - cardW / 2;
          const s3 = PERSPECTIVE / (PERSPECTIVE - zEnd);
          const xEnd3 = (w / 2 + 100) / s3 + cardW / 2;
          x = sign * (xEnd2 + e * (xEnd3 - xEnd2));
          z = zStart + e * (zEnd - zStart);
          rot = 175 + e * (195 - 175);
        }

        const centre = Math.max(0, 1 - abs);
        const tiltX = reduced.current ? 0 : -mouse.current.y * 12 * centre;
        const tiltY = reduced.current ? 0 : mouse.current.x * 15 * centre;

        card.style.zIndex = Math.round(z).toString();
        card.style.opacity = "1";
        card.style.transform = `translateX(${x.toFixed(2)}px) translateZ(${z.toFixed(2)}px) rotateX(${tiltX.toFixed(
          2,
        )}deg) rotateY(${(-sign * rot + tiltY).toFixed(2)}deg) rotateZ(-3deg)`;
      }
    };

    const tick = () => {
      if (visible.current) render();
      frameId.current = requestAnimationFrame(tick);
    };
    render();
    frameId.current = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId.current);
  }, [metrics, count]);

  const current = cards[active];

  return (
    <div className={`w-full ${className}`}>
      <div
        ref={containerRef}
        role="region"
        aria-roledescription="carousel"
        aria-label="Invoice templates"
        tabIndex={0}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        className="relative flex h-[clamp(400px,38vw,520px)] w-full select-none items-center justify-center overflow-hidden outline-none"
        style={{
          touchAction: "pan-y",
          cursor: "grab",
          maskImage: "linear-gradient(90deg, transparent 0, #000 9%, #000 91%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(90deg, transparent 0, #000 9%, #000 91%, transparent 100%)",
        }}
      >
        <div className="relative flex h-full w-full items-center justify-center" style={{ perspective: `${PERSPECTIVE}px` }}>
          <div
            className="absolute"
            style={{ width: metrics.cardW, height: metrics.cardH, transformStyle: "preserve-3d" }}
          >
            {cards.map((card, i) => (
              <div
                key={card.id}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
                className="absolute inset-0"
                style={{ width: metrics.cardW, height: metrics.cardH, transformStyle: "preserve-3d" }}
              >
                {THICKNESS.map((zOffset, layer) => {
                  const isFront = layer === THICKNESS.length - 1;
                  const isBack = layer === 0;

                  if (!isFront && !isBack) {
                    return (
                      <div
                        key={layer}
                        className="pointer-events-none absolute inset-0 rounded-[10px]"
                        style={{ background: "#cfc8bb", transform: `translateZ(${zOffset}px)` }}
                      />
                    );
                  }

                  if (isFront) {
                    return (
                      <div
                        key={layer}
                        className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px] bg-white"
                        style={{
                          transform: `translateZ(${zOffset}px)`,
                          backfaceVisibility: "hidden",
                          boxShadow: "0 0 0 1px rgba(255,255,255,0.15), inset 0 1px 1px rgba(255,255,255,0.4)",
                        }}
                      >
                        {/* Drawn at twice the size and scaled down, so the text stays crisp once the card is pulled towards you. */}
                        <div style={{ width: metrics.cardW * 2, transform: "scale(0.5)", transformOrigin: "0 0" }}>{card.front}</div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={layer}
                      className="pointer-events-none absolute inset-0 overflow-hidden rounded-[10px]"
                      style={{
                        transform: `translateZ(${zOffset}px) rotateY(180deg)`,
                        backfaceVisibility: "hidden",
                        background: `linear-gradient(160deg, ${card.primary} 0%, #171614 78%)`,
                        boxShadow: "0 0 0 1px rgba(255,255,255,0.15), inset 0 1px 1px rgba(255,255,255,0.15)",
                      }}
                    >
                      <div className="absolute inset-0 bg-black/35" />
                      <div className="absolute inset-x-0 top-[9%] h-[8%] bg-black/80" />
                      <div
                        className="absolute bottom-[6%] left-[8%] right-[8%] flex flex-col gap-1 text-left"
                        style={{ fontFamily: '"JetBrains Mono", ui-monospace, Menlo, Consolas, monospace' }}
                      >
                        <span className="text-[clamp(10px,1.1vw,13px)] font-medium uppercase tracking-[0.14em] text-white">
                          {card.name}
                        </span>
                        <span className="text-[clamp(8px,0.85vw,10px)] text-white/70">
                          {card.category} · {card.color}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>

          {/* The centre card leads to the full gallery; a drag never counts as a click. */}
          <Link
            href={href}
            aria-label={`${current?.name ?? "Template"} — open the template gallery`}
            draggable={false}
            onClick={(e) => {
              if (dragMoved.current > 6) e.preventDefault();
            }}
            className="absolute z-[2000] rounded-[10px] outline-none"
            style={{ width: metrics.cardW, height: metrics.cardH, cursor: "pointer" }}
          />
        </div>
      </div>
    </div>
  );
}
