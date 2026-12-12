"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { hasVerifiedAuthSession, restoreAuthSession } from "../../lib/auth/auth-api";
import { CreateInvoiceSkeleton } from "../ui/Skeleton";
import CreateInvoiceDashboard from "./CreateInvoiceDashboard";

export default function CreateInvoiceRoute() {
  const searchParams = useSearchParams() ?? new URLSearchParams();
  const router = useRouter();
  const hasId = searchParams.has("id");
  const isResumingGuestDraft = searchParams.get("resume") === "1";

  const [mode, setMode] = useState<"checking" | "authed">(() =>
    hasVerifiedAuthSession() ? "authed" : "checking",
  );

  useEffect(() => {
    if (hasId) {
      setMode("authed");
      return;
    }
    if (isResumingGuestDraft) {
      router.replace("/login");
      return;
    }

    let active = true;
    restoreAuthSession()
      .then((session) => {
        if (!active) return;
        setMode(session?.accessToken ? "authed" : "checking");
        if (!session?.accessToken && active) {
          router.replace("/login");
        }
      })
      .catch(() => {
        if (!active) return;
        router.replace("/login");
      });

    return () => {
      active = false;
    };
  }, [hasId, isResumingGuestDraft, router]);

  if (mode === "checking") return <CreateInvoiceSkeleton />;
  return <CreateInvoiceDashboard />;
}
