"use client";

import { useEffect, useState, type PropsWithChildren } from "react";
import { useRouter } from "next/navigation";
import { AUTH_SIGNED_OUT_EVENT, clearAuthSession, getCachedAuthUser, restoreAuthSession } from "../../lib/auth/auth-api";
import { Skeleton } from "../ui/Skeleton";
import NotificationBell from "../notifications/NotificationBell";
import AppProfileMenu from "../layout/AppProfileMenu";

export default function RequireWorkspaceSession({ children }: PropsWithChildren) {
  const router = useRouter();
  const [cachedProfile, setCachedProfile] = useState<{ name: string; photoURL?: string }>({ name: "—" });
  // Already signed in (e.g. coming back from /create): render straight away,
  // without a blank "Restoring your session" frame. The check below still runs.
  // Start unchecked so the first client render matches the server-rendered
  // loading frame; the session restore effect below flips to authorized.
  const [authorized, setAuthorized] = useState(false);
  const [checked, setChecked] = useState(false);
  const [offline, setOffline] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const user = getCachedAuthUser();
    if (user) {
      setCachedProfile({
        name: user.fullName?.trim() || user.email.split("@")[0] || "—",
        photoURL: user.photoURL,
      });
    }
  }, []);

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
        <button type="button" className="rounded-full! border! border-[#a8906b]! bg-transparent! px-4! py-2! text-[13px]! text-[#1c1916]! cursor-pointer" onClick={() => setAttempt((value) => value + 1)}>
          Try again
        </button>
      </div>
    );
  }

  if (!checked) {
    // Keep the persistent workspace navigation visible while the page content
    // waits for the session check. Only the content area gets a loading state.
    return (
      <div className="app-workspace-pane">
        <div className="dash-main">
          <header className="dash-topbar">
            <label className="dash-global-search">
              <img src="/figma/dashboard/table-search.svg" alt="" />
              <input type="search" placeholder="Search by invoice number, client name, email or company" aria-label="Search all invoices and clients" readOnly />
            </label>
            <div className="dash-topbar-actions">
              <NotificationBell className="dash-notification" />
              <AppProfileMenu
                name={cachedProfile.name}
                photoURL={cachedProfile.photoURL}
                triggerClassName="dash-account"
                avatarClassName="dash-account-avatar"
              />
            </div>
          </header>
          <div role="status" aria-label="Loading workspace content" style={{ display: "flex", flexDirection: "column", gap: 24, padding: 36, width: "100%" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <Skeleton width={240} height={30} />
              <Skeleton width={380} height={14} />
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 18 }}>
              {Array.from({ length: 3 }, (_, index) => (
                <div key={index} style={{ display: "flex", flexDirection: "column", gap: 14, padding: 20, border: "1px solid rgba(28,25,22,.1)", borderRadius: 16, background: "#ffffff" }}>
                  <Skeleton width="45%" height={12} />
                  <Skeleton width="62%" height={26} />
                  <Skeleton width="72%" height={12} />
                </div>
              ))}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 18, padding: 20, border: "1px solid rgba(28,25,22,.1)", borderRadius: 16, background: "#ffffff" }}>
              <Skeleton width={180} height={20} />
              {Array.from({ length: 5 }, (_, index) => <Skeleton key={index} width="100%" height={38} radius={8} />)}
            </div>
          </div>
        </div>
      </div>
    );
  }
  return authorized ? children : null;
}
