"use client";

import { useEffect, useRef, useState } from "react";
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

      <aside className="auth-showcase" aria-label="InvoiceStudio">
        <div className="auth-showcase-art" aria-hidden="true">
          <span className="auth-art-glow auth-art-glow--top" />
          <span className="auth-art-glow auth-art-glow--bottom" />
          <span className="auth-art-rings" />
        </div>

        <div
          className="auth-testimonial"
          onMouseEnter={() => { hovered.current = true; }}
          onMouseLeave={() => { hovered.current = false; }}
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
