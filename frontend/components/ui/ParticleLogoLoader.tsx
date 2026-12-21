"use client";

import { useEffect, useRef } from "react";

/**
 * Loader: particles scatter, gather into the Invoice XD mark, settle into the exact logo artwork, then
 * disperse and repeat. The shape is sampled from /logo.png, so it always matches the real logo.
 */

const LOGO_SRC = "/logo.png";
const LOGO_RATIO = 170 / 260;
/** Phase lengths in ms: scatter, assemble, hold, disperse. */
const PHASES = [500, 1400, 1000, 900] as const;
/** Padding around the logo, as a share of its width. */
const PAD = 0.3;
const CYCLE = PHASES.reduce((sum, ms) => sum + ms, 0);

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const smooth = (t: number) => t * t * (3 - 2 * t);
const clamp01 = (t: number) => Math.min(1, Math.max(0, t));

type Particle = { tx: number; ty: number; x: number; y: number; r: number; delay: number };

export default function ParticleLogoLoader({
  size = 220,
  label,
  showWord = true,
  onSettled,
}: {
  /** Width of the logo area in CSS pixels. */
  size?: number;
  /** Text shown under the logo (also the accessible name). */
  label?: string;
  showWord?: boolean;
  /** Called once per loop when the logo has fully formed and is about to disperse: a clean moment to leave. */
  onSettled?: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wordRef = useRef<HTMLDivElement>(null);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = Math.round(size * dpr);
    const H = Math.round(size * LOGO_RATIO * dpr);
    // Extra room around the logo so scattered particles are not cut off at the logo's edge.
    const P = Math.round(W * PAD);
    const CW = W + 2 * P;
    const CH = H + 2 * P;
    canvas.width = CW;
    canvas.height = CH;

    // Scatter inside an ellipse so the cloud has soft edges instead of a visible box.
    const scatter = () => {
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random());
      return { x: CW / 2 + Math.cos(a) * r * (CW / 2), y: CH / 2 + Math.sin(a) * r * (CH / 2) };
    };

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let cancelled = false;
    const image = new Image();

    image.onload = () => {
      if (cancelled) return;
      const LOADER_COLOR = "#a8906b";

      // Create a tinted copy of the logo in the theme accent colour so it stays visible on light backgrounds.
      const off = document.createElement("canvas");
      off.width = W;
      off.height = H;
      const octx = off.getContext("2d", { willReadFrequently: true });
      if (!octx) return;
      octx.drawImage(image, 0, 0, W, H);
      const data = octx.getImageData(0, 0, W, H).data;
      octx.globalCompositeOperation = "source-in";
      octx.fillStyle = LOADER_COLOR;
      octx.fillRect(0, 0, W, H);
      octx.globalCompositeOperation = "source-over";

      if (reduced) {
        ctx.drawImage(off, P, P, W, H);
        if (wordRef.current) wordRef.current.style.opacity = "1";
        window.setTimeout(() => { if (!cancelled) settledRef.current?.(); }, 900);
        return;
      }

      const step = Math.max(2, Math.round(3 * dpr));
      const colour = LOADER_COLOR;
      const particles: Particle[] = [];
      for (let y = 0; y < H; y += step) {
        for (let x = 0; x < W; x += step) {
          const i = (y * W + x) * 4;
          if (data[i + 3] > 128) {
            particles.push({
              tx: x + P, ty: y + P,
              ...scatter(),
              r: (0.9 + Math.random() * 0.8) * dpr,
              delay: Math.random() * 0.6,
            });
          }
        }
      }

      const start = performance.now();
      let lastPhase = -1;
      let settledCycle = -1;
      const frame = (now: number) => {
        const elapsed = now - start;
        const cycle = elapsed % CYCLE;
        let phase = 0;
        let acc = 0;
        for (let i = 0; i < PHASES.length; i++) {
          if (cycle < acc + PHASES[i]) { phase = i; break; }
          acc += PHASES[i];
        }
        const local = (cycle - acc) / PHASES[phase];
        const cycleNo = Math.floor(elapsed / CYCLE);
        if (phase === 2 && local >= 0.7 && settledCycle !== cycleNo) {
          settledCycle = cycleNo;
          settledRef.current?.();
        }

        if (phase !== lastPhase) {
          lastPhase = phase;
          if (phase === 0) {
            for (const p of particles) { Object.assign(p, scatter()); p.delay = Math.random() * 0.6; }
          }
          if (wordRef.current) wordRef.current.style.opacity = phase === 2 ? "1" : "0";
        }

        ctx.clearRect(0, 0, CW, CH);
        // In the hold phase the particles hand over to the exact logo artwork, then it hands back.
        const logoAlpha = phase === 2 ? smooth(clamp01(local / 0.35)) * (1 - smooth(clamp01((local - 0.85) / 0.15))) : 0;
        const dotAlpha = phase === 0 ? 0.45 : phase === 2 ? 0.95 * (1 - logoAlpha) : 0.95;

        if (dotAlpha > 0.01) {
          ctx.fillStyle = colour;
          ctx.globalAlpha = dotAlpha;
          for (const p of particles) {
            let x: number;
            let y: number;
            if (phase === 1) {
              const e = ease(clamp01((local - p.delay * 0.3) / 0.85));
              x = p.x + (p.tx - p.x) * e;
              y = p.y + (p.ty - p.y) * e;
            } else if (phase === 2) {
              x = p.tx;
              y = p.ty;
            } else if (phase === 3) {
              const k = ease(local);
              x = p.tx + (p.x - p.tx + (p.tx - CW / 2) * 0.6) * k;
              y = p.ty + (p.y - p.ty + (p.ty - CH / 2) * 0.6) * k;
            } else {
              x = p.x + Math.sin(elapsed / 500 + p.delay * 10) * 8 * dpr;
              y = p.y + Math.cos(elapsed / 500 + p.delay * 10) * 8 * dpr;
            }
            ctx.beginPath();
            ctx.arc(x, y, p.r, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        if (logoAlpha > 0.01) {
          ctx.globalAlpha = logoAlpha;
          ctx.drawImage(off, P, P, W, H);
        }
        ctx.globalAlpha = 1;
        raf = requestAnimationFrame(frame);
      };
      raf = requestAnimationFrame(frame);
    };
    image.src = LOGO_SRC;

    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [size]);

  return (
    <div role="status" aria-label={label ?? "Loading"} className="flex flex-col items-center gap-4">
      <div
        style={{ width: size, height: size * LOGO_RATIO, marginBlock: size * PAD * 0.6 }}
        className="relative"
      >
        <canvas
          ref={canvasRef}
          aria-hidden
          className="pointer-events-none absolute"
          style={{ width: size * (1 + 2 * PAD), height: size * (LOGO_RATIO + 2 * PAD), left: -size * PAD, top: -size * PAD }}
        />
      </div>
      {showWord ? (
        <div
          ref={wordRef}
          aria-hidden
          className="text-[22px] tracking-[0.02em] text-[#1c1916] opacity-0 transition-opacity duration-500 [font-family:var(--display,Georgia,serif)]"
        >
          Invoice XD
        </div>
      ) : null}
      {label ? <div className="text-[13px] text-[#5c554c]">{label}</div> : null}
    </div>
  );
}
