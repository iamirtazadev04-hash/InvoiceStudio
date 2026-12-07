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
import styles from "./ToastProvider.module.css";

type ToastType = "success" | "error" | "info" | "warning";

const TOAST_LIMIT = 4;
const TOAST_TITLES: Record<ToastType, string> = {
  success: "Success!",
  error: "Error!",
  info: "Info",
  warning: "Warning",
};

interface ToastOptions {
  type?: ToastType;
  duration?: number;
}

interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}

type ShowToast = (message: string, options?: ToastOptions) => number | undefined;

const ToastContext = createContext<ShowToast | null>(null);

const dismissById = new Map<number, () => void>();

export function removeToast(id: number): void {
  const dismiss = dismissById.get(id);
  if (dismiss) {
    dismiss();
    dismissById.delete(id);
  }
}

function ToastIcon({ type }: { type: ToastType }) {
  return (
    <svg className={styles.icon} viewBox="0 0 64 64" aria-hidden="true">
      {type === "success" ? (
        <>
          <circle cx="32" cy="32" r="30" />
          <path d="m18 32 9 9 19-20" />
        </>
      ) : type === "error" ? (
        <>
          <circle cx="32" cy="32" r="30" />
          <path d="M32 17v20" />
          <circle className={styles.iconDot} cx="32" cy="47" r="2.5" />
        </>
      ) : type === "info" ? (
        <>
          <circle cx="32" cy="32" r="30" />
          <path d="M32 29v17" />
          <circle className={styles.iconDot} cx="32" cy="19" r="2.5" />
        </>
      ) : (
        <>
          <path d="M28.5 6.7 3.8 49.5c-2.2 3.8 .5 8.5 4.9 8.5h46.6c4.4 0 7.1-4.7 4.9-8.5L35.5 6.7c-1.6-2.8-5.4-2.8-7 0Z" />
          <path d="M32 22v16" />
          <circle className={styles.iconDot} cx="32" cy="47" r="2.5" />
        </>
      )}
    </svg>
  );
}

export function useToast(): ShowToast {
  const showToast = useContext(ToastContext);
  if (!showToast) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return showToast;
}

export default function ToastProvider({ children }: PropsWithChildren) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastsRef = useRef<ToastMessage[]>([]);
  const nextId = useRef(0);
  const timersRef = useRef(new Map<number, number>());

  const dismissToast = useCallback((id: number) => {
    const timer = timersRef.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timersRef.current.delete(id);
    dismissById.delete(id);
    const remaining = toastsRef.current.filter((item) => item.id !== id);
    toastsRef.current = remaining;
    setToasts(remaining);
  }, []);

  const showToast = useCallback<ShowToast>((message, options) => {
    const text = message.trim();
    if (!text) return undefined;

    const id = ++nextId.current;
    const next = [
      ...toastsRef.current,
      { id, message: text, type: options?.type ?? "info" },
    ];
    const removed = next.slice(0, Math.max(0, next.length - TOAST_LIMIT));
    const visible = next.slice(-TOAST_LIMIT);
    for (const item of removed) {
      const timer = timersRef.current.get(item.id);
      if (timer !== undefined) window.clearTimeout(timer);
      timersRef.current.delete(item.id);
      dismissById.delete(item.id);
    }
    toastsRef.current = visible;
    setToasts(visible);

    const dismiss = () => dismissToast(id);
    dismissById.set(id, dismiss);

    timersRef.current.set(
      id,
      window.setTimeout(() => dismissToast(id), options?.duration ?? 5000),
    );
    return id;
  }, [dismissToast]);

  useEffect(
    () => () => {
      for (const timer of timersRef.current.values()) window.clearTimeout(timer);
      timersRef.current.clear();
    },
    [],
  );

  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className={styles.host} aria-live="polite" aria-relevant="additions text">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={styles.toast}
            data-type={toast.type}
            role={toast.type === "error" ? "alert" : "status"}
          >
            <ToastIcon type={toast.type} />
            <div className={styles.content}>
              <strong className={styles.title}>{TOAST_TITLES[toast.type]}</strong>
              <span className={styles.message}>{toast.message}</span>
            </div>
            <button
              type="button"
              className={styles.dismiss}
              aria-label="Dismiss notification"
              onClick={() => dismissToast(toast.id)}
            >
              ?
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
