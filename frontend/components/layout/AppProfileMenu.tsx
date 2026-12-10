"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { logoutAuthUser } from "../../lib/auth/auth-api";
import UserAvatar from "../auth/UserAvatar";
import styles from "./AppProfileMenu.module.css";
import { useRemembered } from "../../lib/utils/useRemembered";
import { useConfirmation } from "../ui/ConfirmationProvider";
import { useToast } from "../ui/ToastProvider";

interface AppProfileMenuProps {
  name: string;
  photoURL?: string;
  triggerClassName?: string;
  avatarClassName?: string;
  triggerVariant?: "account" | "more";
}

export default function AppProfileMenu({
  name,
  photoURL,
  triggerClassName,
  avatarClassName,
  triggerVariant = "account",
}: AppProfileMenuProps) {
  const router = useRouter();
  const shownName = useRemembered("account", name === "—" ? "" : name) || name;
  const shownPhoto = useRemembered("account-photo", photoURL ?? "") || photoURL;
  const confirm = useConfirmation();
  const showToast = useToast();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function onPointerDown(event: PointerEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  async function signOut() {
    setOpen(false);
    const message =
      typeof window !== "undefined" && window.location.pathname === "/create"
        ? "Sign out? Unsaved invoice changes will be lost."
        : "Are you sure you want to sign out?";
    if (!await confirm({ title: "Sign out?", message, confirmLabel: "Sign out" })) return;
    await logoutAuthUser();
    showToast("You have been logged out successfully.", { type: "success" });
    router.replace("/login");
  }

  return (
    <div className={styles.root} ref={rootRef}>
      <button
        type="button"
        className={`${styles.trigger}${triggerVariant === "more" ? ` ${styles.moreTrigger}` : ""}${triggerClassName ? ` ${triggerClassName}` : ""}`}
        aria-label={triggerVariant === "more" ? "Profile actions" : "Account menu"}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {triggerVariant === "more" ? (
          <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <circle cx="5" cy="12" r="1.7" />
            <circle cx="12" cy="12" r="1.7" />
            <circle cx="19" cy="12" r="1.7" />
          </svg>
        ) : (
          <>
            <UserAvatar name={shownName} photoURL={shownPhoto} className={avatarClassName ?? ""} />
            <span>{shownName || "?"}</span>
            <svg className={styles.chevron} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </>
        )}
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <button
            type="button"
            role="menuitem"
            className={styles.item}
            onClick={() => {
              setOpen(false);
              router.push("/settings");
            }}
          >
            Profile &amp; settings
          </button>
          <button
            type="button"
            role="menuitem"
            className={`${styles.item} ${styles.danger}`}
            onClick={() => void signOut()}
          >
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
