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

function getConfirmationIcon(options: ConfirmationOptions) {
  const text = `${options.title ?? ""} ${options.titleLead ?? ""} ${options.titleAccent ?? ""} ${options.confirmLabel ?? ""}`.toLowerCase();
  if (/delete|remove/.test(text)) return "delete";
  if (/archive/.test(text)) return "archive";
  if (/cancel/.test(text)) return "cancel";
  return options.tone === "danger" ? "warning" : "info";
}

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
  const icon = pending ? getConfirmationIcon(pending) : "info";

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
            className={styles.dialog}
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirmation-title"
            aria-describedby="confirmation-message"
            onKeyDown={(event) => {
              if (event.key === "Escape") settle(false);
            }}
          >
            <div className={styles.header}>
              <span className={styles.heading} aria-hidden="true">
                {pending.titleLead ? `${pending.titleLead}${pending.titleAccent ?? ""}` : pending.title ?? "Are you sure?"}
              </span>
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
            </div>
            <div className={styles.content}>
              <span className={styles.mark} aria-hidden="true">
                <span className={styles.markInner}>
                  {icon === "delete" ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" shapeRendering="geometricPrecision">
                      <path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6" />
                    </svg>
                  ) : icon === "archive" ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 7h16v13H4zM3 4h18v3H3zM9 11h6" />
                    </svg>
                  ) : icon === "cancel" ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <circle cx="12" cy="12" r="9" />
                      <path d="m9 9 6 6m0-6-6 6" />
                    </svg>
                  ) : icon === "warning" ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="m10.3 3.9-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.7-3.1l-8-14a2 2 0 0 0-3.4 0Z" />
                      <path d="M12 9v4m0 4h.01" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 11v5m0-8h.01" />
                    </svg>
                  )}
                </span>
              </span>
              <div className={styles.copy}>
                <h2 id="confirmation-title">
                  {pending.titleLead ? `${pending.titleLead}${pending.titleAccent ?? ""}` : pending.title ?? "Are you sure?"}
                </h2>
                <p id="confirmation-message">
                  {pending.messageLead ? <>{pending.messageLead}<strong>{pending.messageAccent}</strong>{pending.messageTail}</> : pending.message}
                </p>
              </div>
              <div className={styles.actions}>
                <button type="button" className={styles.cancel} onClick={() => settle(false)}>
                  {pending.cancelLabel ?? "Cancel"}
                </button>
                <button
                  type="button"
                  autoFocus
                  className={`${styles.confirm}${pending.tone === "danger" ? ` ${styles.danger}` : ""}`}
                  onClick={() => settle(true)}
                >
                  {pending.confirmLabel ?? "Continue"}
                </button>
              </div>
            </div>
          </section>
        </div>
      ) : null}
    </ConfirmationContext.Provider>
  );
}
