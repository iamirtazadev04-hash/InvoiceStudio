"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { usePathname } from "next/navigation";
import styles from "./ConfirmationProvider.module.css";

export interface ConfirmationOptions {
  title?: string;
  titleLead?: string;
  titleAccent?: string;
  message: string;
  messageLead?: string;
  messageAccent?: string;
  messageTail?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "danger";
}

type PendingConfirmation = ConfirmationOptions & { id: number };
type ConfirmationContextValue = { confirm: (options: ConfirmationOptions) => Promise<boolean> };

const ConfirmationContext = createContext<ConfirmationContextValue | null>(null);

export function useConfirmation() {
  const value = useContext(ConfirmationContext);
  if (!value) throw new Error("useConfirmation must be used inside ConfirmationProvider");
  return value.confirm;
}

export default function ConfirmationProvider({ children }: PropsWithChildren) {
  const pathname = usePathname();
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const resolver = useRef<((confirmed: boolean) => void) | null>(null);
  const nextId = useRef(0);
  const previousPathname = useRef(pathname);

  const confirm = useCallback((options: ConfirmationOptions) => {
    resolver.current?.(false);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
      setPending({ ...options, id: ++nextId.current });
    });
  }, []);

  const settle = useCallback((confirmed: boolean) => {
    resolver.current?.(confirmed);
    resolver.current = null;
    setPending(null);
  }, []);

  useEffect(() => () => resolver.current?.(false), []);
  useEffect(() => {
    if (previousPathname.current === pathname) return;
    previousPathname.current = pathname;
    settle(false);
  }, [pathname, settle]);

  return (
    <ConfirmationContext.Provider value={{ confirm }}>
      <div className={pending ? styles.backgroundBlur : undefined}>{children}</div>
      {pending ? (
        <div
          className={styles.backdrop}
        >
          <section
            key={pending.id}
            className={`${styles.dialog}${pending.tone === "danger" ? ` ${styles.dangerDialog}` : ""}`}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
            aria-describedby="confirmation-message"
            onKeyDown={(event) => {
              if (event.key === "Escape") settle(false);
            }}
          >
            <button
              type="button"
              className={styles.close}
              aria-label="Close confirmation"
              onClick={() => settle(false)}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                <path d="m6 6 12 12M18 6 6 18" />
              </svg>
            </button>
            <div className={styles.content}>
            <span className={`${styles.mark}${pending.tone === "danger" ? ` ${styles.dangerMark}` : ""}`} aria-hidden="true">
              {pending.tone === "danger" ? (
                <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 9h20M11 9V6h10v3M9 9l1.5 17h11L23 9M13 13v9m6-9v9" />
                </svg>
              ) : "?"}
            </span>
            <span className={styles.divider} aria-hidden="true" />
            <div className={styles.copy}>
              <h2 id="confirmation-title">
                {pending.titleLead ? <>{pending.titleLead}<span>{pending.titleAccent}</span></> : pending.title ?? "Are you sure?"}
              </h2>
              <p id="confirmation-message">
                {pending.messageLead ? <>{pending.messageLead}<strong>{pending.messageAccent}</strong>{pending.messageTail}</> : pending.message}
              </p>
            </div>
            <div className={styles.actions}>
              <button type="button" className={styles.cancel} onClick={() => settle(false)}>
                {pending.cancelLabel === "Keep editing" ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="m15 5 4 4M4 20l4.5-1 10-10a2.1 2.1 0 0 0-3-3l-10 10L4 20Z" />
                  </svg>
                ) : null}
                {pending.cancelLabel ?? "Cancel"}
              </button>
              <button
                type="button"
                autoFocus
                className={`${styles.confirm}${pending.tone === "danger" ? ` ${styles.danger}` : ""}`}
                onClick={() => settle(true)}
              >
                {pending.tone === "danger" ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M4 7h16M10 7V4h4v3M6 7l1 14h10l1-14M10 11v6m4-6v6" />
                  </svg>
                ) : null}
                {pending.confirmLabel ?? "Continue"}
              </button>
            </div>
            </div>
            {pending.tone === "danger" ? <aside className={styles.illustration} aria-hidden="true">
              <svg viewBox="0 0 300 360" fill="none" xmlns="http://www.w3.org/2000/svg">
                <defs>
                  <linearGradient id="paper" x1="92" y1="42" x2="207" y2="184" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#F4E7D0" />
                    <stop offset="1" stopColor="#BDA98C" />
                  </linearGradient>
                  <linearGradient id="bin" x1="69" y1="184" x2="229" y2="335" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#77736C" />
                    <stop offset=".48" stopColor="#252422" />
                    <stop offset="1" stopColor="#090909" />
                  </linearGradient>
                  <linearGradient id="rim" x1="74" y1="184" x2="227" y2="222" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#C7B89E" />
                    <stop offset=".45" stopColor="#55514A" />
                    <stop offset="1" stopColor="#D5C5A8" />
                  </linearGradient>
                  <filter id="softShadow" x="22" y="10" width="258" height="350" colorInterpolationFilters="sRGB" filterUnits="userSpaceOnUse">
                    <feGaussianBlur stdDeviation="9" />
                  </filter>
                </defs>
                <ellipse cx="151" cy="318" rx="108" ry="15" fill="#D4B988" fillOpacity=".13" filter="url(#softShadow)" />
                <ellipse cx="151" cy="315" rx="111" ry="17" stroke="#C8B18A" strokeOpacity=".72" strokeWidth="1.5" />
                <g transform="rotate(12 165 111)">
                  <path d="M112 34a8 8 0 0 1 8-8h69l36 38v115a8 8 0 0 1-8 8h-97a8 8 0 0 1-8-8V34Z" fill="url(#paper)" />
                  <path d="M189 26v31a8 8 0 0 0 8 8h28" fill="#9E8B70" />
                  <path d="M137 66h52M132 89h69M128 112h64M124 135h58" stroke="#514D46" strokeWidth="7" strokeLinecap="round" strokeOpacity=".8" />
                </g>
                <path d="M72 188h158l-13 121a18 18 0 0 1-18 16h-96a18 18 0 0 1-18-16L72 188Z" fill="url(#bin)" stroke="#716A5F" strokeWidth="2" />
                <path d="M83 203v84m36-82v98m37-98v98m37-98v82" stroke="#999084" strokeOpacity=".4" strokeWidth="6" strokeLinecap="round" />
                <ellipse cx="151" cy="190" rx="80" ry="23" fill="url(#rim)" stroke="#BDB09A" strokeWidth="2" />
                <ellipse cx="151" cy="190" rx="62" ry="13" fill="#090909" stroke="#514C43" strokeWidth="2" />
                <path d="M72 187c10 17 147 18 158 0" stroke="#D0C1A6" strokeOpacity=".72" strokeWidth="3" />
                <path d="m52 124 17-6m163-3 18-8M42 254l16 7m185-7 16-8" stroke="#D4C1A0" strokeWidth="5" strokeLinecap="round" opacity=".8" />
              </svg>
            </aside> : null}
          </section>
        </div>
      ) : null}
    </ConfirmationContext.Provider>
  );
}
