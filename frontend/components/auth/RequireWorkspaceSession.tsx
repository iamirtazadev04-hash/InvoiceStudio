"use client";

import { useEffect, useState, type PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { clearAuthSession, getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";

// Set once a session check has passed in this tab. It is false on a full page
// load, so the server and browser still render the same first screen.
let verified = false;

export default function RequireWorkspaceSession({ children }: PropsWithChildren) {
  const router = useRouter();
  // Already signed in (e.g. coming back from /create): render straight away,
  // without a blank "Restoring your session" frame. The check below still runs.
  const [authorized, setAuthorized] = useState(() => verified && Boolean(getCachedAuthUser()));
  const [checked, setChecked] = useState(authorized);

  useEffect(() => {
    let active = true;

    restoreAuthSession()
      .then((session) => {
        if (!active) return;
        if (session?.accessToken) {
          verified = true;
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
      <div className="dash-loading" role="status" style={{ minHeight: "var(--app-vh, 100dvh)" }}>
        Restoring your session…
      </div>
    );
  }
  return authorized ? children : null;
}
