"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PropsWithChildren, ReactNode } from "react";
import BrandLogo from "../ui/BrandLogo";

const TESTIMONIALS = [
  {
    quote:
      "Invoice XD makes billing feel effortless. Create professional invoices, share them with clients, and track payments in one place.",
    initials: "XD",
    author: "Invoice XD",
    role: "Simple invoicing for growing businesses",
  },
  {
    quote:
      "I went from messy spreadsheets to sending client-ready PDF invoices over WhatsApp in under a minute.",
    initials: "AK",
    author: "Aarav Kapoor",
    role: "Freelance Product Designer",
  },
  {
    quote:
      "Automatic tax calculations and clean templates save our studio hours every single week.",
    initials: "SR",
    author: "Sara Rahman",
    role: "Founder, PixelCraft Studio",
  },
  {
    quote:
      "Having client history, due dates, and instant export in one workspace keeps our cash flow crystal clear.",
    initials: "DM",
    author: "Daniel Mercer",
    role: "Independent Consultant",
  },
] as const;

type AuthShellProps = PropsWithChildren<{
  variant: "login" | "signup" | "reset" | "verify";
  title: ReactNode;
  description: string;
}>;

const ART_BARS = [
  "auth-art-bar--1",
  "auth-art-bar--2",
  "auth-art-bar--3",
  "auth-art-bar--4",
  "auth-art-bar--5",
  "auth-art-bar--6",
  "auth-art-bar--7",
  "auth-art-bar--8",
  "auth-art-bar--9",
  "auth-art-bar--10",
  "auth-art-bar--11",
  "auth-art-bar--12",
];

const GLASS_STRIPES = Array.from({ length: 7 }, (_, index) => index);

function AuthArtPanel({ mirrored = false }: { mirrored?: boolean }) {
  return (
    <div
      className={`auth-art-tile ${
        mirrored ? "auth-art-tile--mirrored" : "auth-art-tile--rotated"
      }`}
      aria-hidden="true"
    >
      <span className="auth-art-ellipse auth-art-ellipse--top" />
      <span className="auth-art-ellipse auth-art-ellipse--bottom" />
      <span
        className={`auth-art-vector ${
          mirrored ? "auth-art-vector--alt" : ""
        }`}
      />

      {ART_BARS.map((barClass) => (
        <span className={`auth-art-bar ${barClass}`} key={barClass}>
          <i />
        </span>
      ))}

      <span className="auth-art-glass">
        <span className="auth-art-glass-frame">
          {GLASS_STRIPES.map((stripe) => (
            <span className="auth-art-stripe" key={stripe}>
              <span className="auth-art-stripe-fill" />
            </span>
          ))}
        </span>
      </span>
    </div>
  );
}

export default function AuthShell({
  variant,
  title,
  description,
  children,
}: AuthShellProps) {
  const hasIntro = Boolean(title || description);
  const showcaseRef = useRef<HTMLElement>(null);
  const [slideIndex, setSlideIndex] = useState(0);
  const [slidePhase, setSlidePhase] = useState<"visible" | "exit" | "enter">("visible");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let exitTimer: number | null = null;
    let enterRaf: number | null = null;

    const intervalId = window.setInterval(() => {
      setSlidePhase("exit");
      exitTimer = window.setTimeout(() => {
        setSlideIndex((prev) => (prev + 1) % TESTIMONIALS.length);
        setSlidePhase("enter");
        enterRaf = window.requestAnimationFrame(() => {
          window.requestAnimationFrame(() => {
            setSlidePhase("visible");
          });
        });
      }, 400);
    }, 4000);

    return () => {
      window.clearInterval(intervalId);
      if (exitTimer !== null) window.clearTimeout(exitTimer);
      if (enterRaf !== null) window.cancelAnimationFrame(enterRaf);
    };
  }, [paused]);

  const currentSlide = TESTIMONIALS[slideIndex]!;

  useLayoutEffect(() => {
    const el = showcaseRef.current;
    if (!el) return;
    let frameId: number | null = null;

    const updateScale = () => {
      if (!el) return;
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w > 0 && h > 0) {
        const scale = Math.max(w / 708, h / 906, 1);
        const artEl = el.querySelector(".auth-showcase-art") as HTMLElement | null;
        if (artEl) {
          artEl.style.transform = `scale(${scale})`;
          artEl.style.transformOrigin = "center center";
        }
      }
    };

    const schedule = () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = requestAnimationFrame(updateScale);
    };

    updateScale();
    const observer = new ResizeObserver(schedule);
    observer.observe(el);
    window.addEventListener("resize", schedule);

    return () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      observer.disconnect();
      window.removeEventListener("resize", schedule);
    };
  }, []);

  return (
    <main className={`auth-page auth-page--${variant}`}>
      <section
        className="auth-panel"
        aria-labelledby={hasIntro ? "auth-title" : undefined}
      >
        <div className="auth-content">
          <BrandLogo href="/" className="auth-brand" />
          {hasIntro && (
            <div className="auth-intro">
              {title && <h1 id="auth-title">{title}</h1>}
              {description && (
                <p className="auth-description">{description}</p>
              )}
            </div>
          )}
          {children}
        </div>
      </section>

      <aside
        ref={showcaseRef}
        className="auth-showcase"
        aria-label="Invoice XD"
      >
        <div className="auth-showcase-art" aria-hidden="true">
          <AuthArtPanel />
          <AuthArtPanel mirrored />
        </div>

        <div
          className="auth-testimonial"
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
        >
          <div className={`auth-testimonial-slide auth-testimonial-slide--${slidePhase}`}>
            <p className="auth-testimonial-quote">{currentSlide.quote}</p>
            <div className="auth-testimonial-author">
              <span className="auth-avatar" aria-hidden="true">
                {currentSlide.initials}
              </span>
              <span>
                <strong>{currentSlide.author}</strong>
                <small>{currentSlide.role}</small>
              </span>
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}
