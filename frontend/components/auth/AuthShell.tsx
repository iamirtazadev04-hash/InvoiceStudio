"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PropsWithChildren, ReactNode } from "react";

type AuthShellProps = PropsWithChildren<{
  variant: "login" | "signup" | "reset" | "verify";
  title: ReactNode;
  description: string;
}>;

const TESTIMONIALS = [
  {
    quote:
      "InvoiceStudio makes billing feel effortless. Creating professional invoices and sharing them with clients has never been this simple.",
    name: "Imam Athaya",
    role: "Head of Design, Mokanata Studio",
    initials: "IA",
  },
  {
    quote:
      "I used to spend hours every month on invoices. With InvoiceStudio, the whole process takes minutes. It's completely transformed how I run my freelance business.",
    name: "Sara Malik",
    role: "Freelance Brand Strategist",
    initials: "SM",
  },
  {
    quote:
      "The clean templates and instant PDF export are exactly what our agency needed. Our clients love the professional look of every invoice we send.",
    name: "Omar Farooq",
    role: "Co-founder, Pixel Peak Agency",
    initials: "OF",
  },
  {
    quote:
      "Tracking payments and sending reminders used to be a nightmare. InvoiceStudio handles it all in one place — it's the tool I wish I had from day one.",
    name: "Aisha Raza",
    role: "Owner, AR Consulting",
    initials: "AR",
  },
];

const SLIDE_INTERVAL_MS = 5000;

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
  const [current, setCurrent] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [direction, setDirection] = useState<"in" | "out">("in");
  const hovered = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showcaseRef = useRef<HTMLElement>(null);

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

  function advance() {
    if (animating) return;
    setDirection("out");
    setAnimating(true);
    setTimeout(() => {
      setCurrent((prev) => (prev + 1) % TESTIMONIALS.length);
      setDirection("in");
      setTimeout(() => setAnimating(false), 400);
    }, 400);
  }

  function startTimer() {
    timerRef.current = setTimeout(() => {
      if (!hovered.current) advance();
      startTimer();
    }, SLIDE_INTERVAL_MS);
  }

  useEffect(() => {
    startTimer();
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const t = TESTIMONIALS[current];
  const slideClass = animating
    ? direction === "out"
      ? "auth-testimonial-slide--exit"
      : "auth-testimonial-slide--enter"
    : "auth-testimonial-slide--visible";

  return (
    <main className={`auth-page auth-page--${variant}`}>
      <section
        className="auth-panel"
        aria-labelledby={hasIntro ? "auth-title" : undefined}
      >
        <div className="auth-content">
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
        aria-label="InvoiceStudio"
      >
        <div className="auth-showcase-art" aria-hidden="true">
          <AuthArtPanel />
          <AuthArtPanel mirrored />
        </div>

        <div
          className="auth-testimonial"
          onMouseEnter={() => {
            hovered.current = true;
          }}
          onMouseLeave={() => {
            hovered.current = false;
          }}
        >
          <div className={`auth-testimonial-slide ${slideClass}`}>
            <h2>{t.quote}</h2>
            <div className="auth-testimonial-author">
              <span className="auth-avatar" aria-hidden="true">
                {t.initials}
              </span>
              <span>
                <strong>{t.name}</strong>
                <small>{t.role}</small>
              </span>
            </div>
          </div>
        </div>
      </aside>
    </main>
  );
}
