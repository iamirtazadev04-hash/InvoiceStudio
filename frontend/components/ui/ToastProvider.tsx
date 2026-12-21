"use client";

import {
  createContext,
  useCallback,
  useContext,
  type PropsWithChildren,
} from "react";
import toast, { Toaster } from "react-hot-toast";

type ToastType = "success" | "error" | "info" | "warning";

interface ToastOptions {
  type?: ToastType;
  duration?: number;
}

type ShowToast = (message: string, options?: ToastOptions) => string | undefined;

const ToastContext = createContext<ShowToast | null>(null);

function StatusIcon({ type }: { type: "info" | "warning" }) {
  const color = type === "warning" ? "#f59e0b" : "#60a5fa";
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flexShrink: 0 }}
    >
      {type === "warning" ? (
        <>
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
          <line x1="12" y1="9" x2="12" y2="13" />
          <line x1="12" y1="17" x2="12.01" y2="17" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="16" x2="12" y2="12" />
          <line x1="12" y1="8" x2="12.01" y2="8" />
        </>
      )}
    </svg>
  );
}

export function removeToast(id: string | number): void {
  toast.dismiss(String(id));
}

export function useToast(): ShowToast {
  const showToast = useContext(ToastContext);
  if (!showToast) {
    throw new Error("useToast must be used within a ToastProvider.");
  }
  return showToast;
}

export default function ToastProvider({ children }: PropsWithChildren) {
  const showToast = useCallback<ShowToast>((message, options) => {
    const text = (message || "").trim();
    if (!text) return undefined;

    const toastOptions = options?.duration ? { duration: options.duration } : undefined;
    const type = options?.type ?? "info";

    if (type === "success") {
      return toast.success(text, toastOptions);
    }
    if (type === "error") {
      return toast.error(text, toastOptions);
    }
    if (type === "warning") {
      return toast(text, { ...toastOptions, icon: <StatusIcon type="warning" /> });
    }
    return toast(text, { ...toastOptions, icon: <StatusIcon type="info" /> });
  }, []);

  return (
    <ToastContext.Provider value={showToast}>
      <Toaster
        position="top-right"
        containerStyle={{ zIndex: 20000 }}
        toastOptions={{
          duration: 4000,
          style: {
            background: "#262321",
            color: "#f5f1eb",
            fontSize: "13.5px",
            fontWeight: 500,
            lineHeight: "1.4",
            padding: "11px 16px",
            borderRadius: "12px",
            maxWidth: "440px",
            border: "1px solid rgba(168, 144, 107, 0.35)",
            boxShadow: "0 12px 30px rgba(28, 25, 22, 0.22)",
          },
        }}
      />
      {children}
    </ToastContext.Provider>
  );
}
