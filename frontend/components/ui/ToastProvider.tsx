"use client";

import type { PropsWithChildren } from "react";
import { Toaster, toast } from "react-hot-toast";

type ToastType = "success" | "error" | "info" | "warning";

interface ToastOptions {
  type?: ToastType;
  duration?: number;
}

type ShowToast = (message: string, options?: ToastOptions) => string | undefined;

export function removeToast(id: string | number): void {
  toast.dismiss(String(id));
}

export function useToast(): ShowToast {
  return (message, options) => {
    const text = (message || "").trim();
    if (!text) return undefined;

    const type = options?.type ?? "info";
    const iconMap: Record<ToastType, string | undefined> = {
      success: "✅",
      error: "❌",
      info: undefined,
      warning: undefined,
    };

    return toast(text, {
      icon: iconMap[type],
      duration: options?.duration ?? 5000,
      position: "top-right",
      style: {
        borderRadius: "21px",
        padding: "16px 28px",
        color: "#fff",
        minHeight: "144px",
        display: "flex",
        alignItems: "center",
        gap: "16px",
        fontSize: "16px",
        lineHeight: "1.35",
      },
      iconTheme: {
        primary: "#10B981",
        secondary: "#F59E0B",
      },
    });
  };
}

export default function ToastProvider({ children }: PropsWithChildren) {
  return (
    <>
      <Toaster position="top-right" />
      {children}
    </>
  );
}
