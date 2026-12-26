"use client";

import { useEffect, useRef, useState } from "react";
import { socialLoginAuthUser } from "../../lib/auth/auth-api";
import { formatFirebaseAuthError, signInWithGithubPopup, signInWithGooglePopup } from "../../lib/auth/firebase";

/** Google / GitHub popup sign-in. `pending` clears by itself when the user closes the popup. */
export function useSocialAuth({
  action,
  onStart,
  onSuccess,
  onError,
}: {
  action: "sign-in" | "sign-up";
  onStart: () => void;
  onSuccess: (provider: "Google" | "GitHub") => void;
  onError: (message: string) => void;
}) {
  const [pending, setPending] = useState(false);
  const popupOpen = useRef(false);
  const focusTimer = useRef<number | undefined>(undefined);

  useEffect(() => {
    function handleWindowFocus() {
      if (!popupOpen.current) return;
      window.clearTimeout(focusTimer.current);
      focusTimer.current = window.setTimeout(() => {
        if (!popupOpen.current) return;
        popupOpen.current = false;
        setPending(false);
      }, 350);
    }
    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
      window.clearTimeout(focusTimer.current);
    };
  }, []);

  function popupClosed() {
    popupOpen.current = false;
    window.clearTimeout(focusTimer.current);
  }

  async function start(provider: "Google" | "GitHub") {
    onStart();
    popupOpen.current = true;
    setPending(true);
    try {
      if (provider === "Google") {
        const profile = await signInWithGooglePopup();
        popupClosed();
        await socialLoginAuthUser(profile.idToken, profile);
      } else {
        const idToken = await signInWithGithubPopup();
        popupClosed();
        await socialLoginAuthUser(idToken);
      }
      onSuccess(provider);
    } catch (error) {
      const code = (error as { code?: string } | null)?.code;
      const text = error instanceof Error ? error.message : String(error);
      const accountExists =
        action === "sign-up" &&
        (code === "account-exists-with-different-credential" || /already exists/i.test(text));
      const message = accountExists
        ? "This account already exists. Please sign in instead."
        : formatFirebaseAuthError(error, `${provider} ${action} failed.`);
      if (message) onError(message);
    } finally {
      popupClosed();
      setPending(false);
    }
  }

  return { pending, start };
}
