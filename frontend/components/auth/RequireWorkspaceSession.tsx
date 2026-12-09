"use client";

import { useEffect, useState, type PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { clearAuthSession, restoreAuthSession } from "../../lib/auth/auth-api";

export default function RequireWorkspaceSession({ children }: PropsWithChildren) {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    let active = true;

    restoreAuthSession()
      .then((session) => {
        if (!active) return;
        if (session?.accessToken) {
          setAuthorized(true);
          setChecked(true);
          return;
        }

        clearAuthSession();
        setChecked(true);
        const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      })
      .catch(() => {
        if (!active) return;
        clearAuthSession();
        setChecked(true);
        const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        router.replace(`/login?next=${encodeURIComponent(next)}`);
      });

    return () => {
      active = false;
    };
  }, [router]);

  if (!checked) {
    return (
      <div className="dash-loading" role="status" style={{ minHeight: "100dvh" }}>
        Restoring your session…
      </div>
    );
  }
  return authorized ? children : null;
}
