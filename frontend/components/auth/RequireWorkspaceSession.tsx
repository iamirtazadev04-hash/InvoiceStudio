"use client";

import { useEffect, useState, type PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { AUTH_SIGNED_OUT_EVENT, clearAuthSession, getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";

// Set once a session check has passed in this tab. It is false on a full page
// load, so the server and browser still render the same first screen.
let verified = false;

export default function RequireWorkspaceSession({ children }: PropsWithChildren) {
  const router = useRouter();
  // Already signed in (e.g. coming back from /create): render straight away,
  // without a blank "Restoring your session" frame. The check below still runs.
  const [authorized, setAuthorized] = useState(() => verified && Boolean(getCachedAuthUser()));
  const [checked, setChecked] = useState(authorized);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    const toLogin = (expired: boolean) => {
      verified = false;
      setAuthorized(false);
      setChecked(true);
      const next = `${window.location.pathname}${window.location.search}${window.location.hash}`;
      router.replace(`/login?next=${encodeURIComponent(next)}${expired ? "&expired=1" : ""}`);
    };

    restoreAuthSession()
      .then((session) => {
        if (!active) return;
        if (session?.accessToken) {
          verified = true;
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
    return (
      <div className="dash-loading" role="status" style={{ minHeight: "var(--app-vh, 100dvh)" }}>
        Restoring your session…
      </div>
    );
  }
  return authorized ? children : null;
}
