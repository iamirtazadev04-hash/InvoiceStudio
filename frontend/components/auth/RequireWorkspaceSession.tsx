"use client";

import { useEffect, useState, type PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { AUTH_SIGNED_OUT_EVENT, clearAuthSession, hasVerifiedAuthSession, restoreAuthSession } from "../../lib/auth/auth-api";
import { Skeleton } from "../ui/Skeleton";

export default function RequireWorkspaceSession({ children }: PropsWithChildren) {
  const router = useRouter();
  // Already signed in (e.g. coming back from /create): render straight away,
  // without a blank "Restoring your session" frame. The check below still runs.
  const [authorized, setAuthorized] = useState(() => hasVerifiedAuthSession());
  const [checked, setChecked] = useState(authorized);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const toLogin = (expired: boolean) => {
      setAuthorized(false);
      setChecked(true);
      const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      router.replace(`/login?next=${encodeURIComponent(next)}${expired ? "&expired=1" : ""}`);
    };

    restoreAuthSession()
      .then((session) => {
        if (!active) return;
        if (session?.accessToken) {
          setOffline(false);
          setAuthorized(true);
          setChecked(true);
          return;
        }
        active = false;
        clearAuthSession();
        toLogin(false);
      })
      .catch(() => {
        // The server could not be reached: keep the session and offer a retry
        // instead of signing the user out.
        if (!active) return;
        setOffline(true);
        setChecked(true);
      });

    // The session ended while the page was open (expired, revoked, or signed
    // out in another tab).
    const onSignedOut = () => {
      if (active) toLogin(true);
    };
    window.addEventListener(AUTH_SIGNED_OUT_EVENT, onSignedOut);

    return () => {
      active = false;
      window.removeEventListener(AUTH_SIGNED_OUT_EVENT, onSignedOut);
    };
  }, [router, attempt]);

  if (offline && !authorized) {
    return (
      <div className="dash-loading" role="alert" style={{ minHeight: "var(--app-vh, 100dvh)", flexDirection: "column", gap: 12 }}>
        <span>We couldn&apos;t reach the server. Check your connection.</span>
        <button type="button" className="rounded-full! border! border-[#d6c5a7]! bg-transparent! px-4! py-2! text-[13px]! text-[#f2ede4]! cursor-pointer" onClick={() => setAttempt((value) => value + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (!checked) {
    // On a hard refresh the sidebar is already on screen (it lives in the shell) but each page draws its own
    // top bar, so without this the bar would be missing until the session is restored. Hold its place with the
    // same frame and sizes; the page's real bar replaces it.
    return (
      <div className="app-workspace-pane">
        <div className="dash-main">
          <header className="dash-topbar" aria-hidden="true">
            <div className="dash-global-search">
              <Skeleton width={16} height={16} radius={4} />
              <Skeleton width={190} height={12} />
            </div>
            <div className="dash-topbar-actions">
              <Skeleton width={36} height={36} radius={10} />
              <Skeleton width={150} height={41} radius={66} />
            </div>
          </header>
          <div className="dash-loading" role="status">
            Restoring your session…
          </div>
        </div>
      </div>
    );
  }
  return authorized ? children : null;
}
