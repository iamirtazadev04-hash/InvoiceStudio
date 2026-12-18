"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthLoadingOverlay from "../ui/AuthLoadingOverlay";
import {
  getPostLoginRedirect,
  loginAuthUser,
  socialLoginAuthUser,
} from "../../lib/auth/auth-api";
import {
  signInWithGooglePopup,
  signInWithGithubPopup,
  formatFirebaseAuthError,
} from "../../lib/auth/firebase";
import { useToast } from "../ui/ToastProvider";

export default function LoginForm() {
  const router = useRouter();
  const showToast = useToast();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const signedInRef = useRef(false);
  const [socialSubmitting, setSocialSubmitting] = useState(false);
  const [signupHref, setSignupHref] = useState("/signup");
  const loginFormRef = useRef<HTMLFormElement>(null);
  const oauthPopupPendingRef = useRef(false);
  const popupFocusTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const clearLoginFields = () => loginFormRef.current?.reset();
    clearLoginFields();
    window.addEventListener("pageshow", clearLoginFields);
    return () => window.removeEventListener("pageshow", clearLoginFields);
  }, []);

  useEffect(() => {
    const next = new URLSearchParams(window.location.search).get("next");
    if (next?.startsWith("/") && !next.startsWith("//") && !next.includes("\\")) {
      setSignupHref(`/signup?next=${encodeURIComponent(next)}`);
    }
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("expired") === "1") {
      showToast("Your session has ended. Please sign in again.", { type: "info" });
      url.searchParams.delete("expired");
    } else if (url.searchParams.get("passwordReset") === "1") {
      showToast("Your password has been reset successfully.", { type: "success" });
      url.searchParams.delete("passwordReset");
    } else {
      return;
    }
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  }, [showToast]);

  useEffect(() => {
    function handleWindowFocus() {
      if (!oauthPopupPendingRef.current) return;
      if (popupFocusTimerRef.current) window.clearTimeout(popupFocusTimerRef.current);
      popupFocusTimerRef.current = window.setTimeout(() => {
        popupFocusTimerRef.current = null;
        if (oauthPopupPendingRef.current) {
          oauthPopupPendingRef.current = false;
          setSocialSubmitting(false);
        }
      }, 350);
    }

    window.addEventListener("focus", handleWindowFocus);
    return () => {
      window.removeEventListener("focus", handleWindowFocus);
      if (popupFocusTimerRef.current) window.clearTimeout(popupFocusTimerRef.current);
    };
  }, []);

  function stopPopupCloseWatch() {
    oauthPopupPendingRef.current = false;
    if (popupFocusTimerRef.current) window.clearTimeout(popupFocusTimerRef.current);
    popupFocusTimerRef.current = null;
  }

  async function showLoginSuccessAndContinue(message: string) {
    showToast(message, { type: "success", duration: 3500 });
    router.push(getPostLoginRedirect());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    try {
      await loginAuthUser(
        String(formData.get("email") ?? "").trim(),
        String(formData.get("password") ?? ""),
      );
      signedInRef.current = true;
      await showLoginSuccessAndContinue("You have been signed in successfully.");
    } catch (submitError) {
      const message = submitError instanceof Error
        ? submitError.message
        : "We could not log you in. Please try again.";
      setError(message);
      showToast(message, { type: "error" });
    } finally {
      // After a successful sign-in keep the loader up until the next page replaces this one.
      if (!signedInRef.current) setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    oauthPopupPendingRef.current = true;
    setSocialSubmitting(true);
    try {
      const googleProfile = await signInWithGooglePopup();
      stopPopupCloseWatch();
      await socialLoginAuthUser(googleProfile.idToken, googleProfile);
      await showLoginSuccessAndContinue("You have been signed in with Google.");
    } catch (submitError: unknown) {
      const msg = formatFirebaseAuthError(submitError, "Google sign-in failed.");
      if (msg) {
        setError(msg);
        showToast(msg, { type: "error" });
      }
    } finally {
      stopPopupCloseWatch();
      setSocialSubmitting(false);
    }
  }

  async function handleGithubLogin() {
    setError("");
    oauthPopupPendingRef.current = true;
    setSocialSubmitting(true);
    try {
      const idToken = await signInWithGithubPopup();
      stopPopupCloseWatch();
      await socialLoginAuthUser(idToken);
      await showLoginSuccessAndContinue("You have been signed in with GitHub.");
    } catch (submitError: unknown) {
      const msg = formatFirebaseAuthError(submitError, "GitHub sign-in failed.");
      if (msg) {
        setError(msg);
        showToast(msg, { type: "error" });
      }
    } finally {
      stopPopupCloseWatch();
      setSocialSubmitting(false);
    }
  }

  return (
    <form ref={loginFormRef} className="auth-form" onSubmit={handleSubmit}>
      {submitting && <AuthLoadingOverlay label="Signing you in…" />}
      {socialSubmitting && <div className="auth-oauth-backdrop" aria-hidden="true" />}
      <label className="auth-field" htmlFor="login-email">
        <span>Email Address</span>
        <span className="auth-input-wrap">
          <img className="auth-input-icon" src="/figma/1c030.svg" alt="" />
          <input
            id="login-email"
            type="email"
            name="email"
            placeholder="Email address"
            autoComplete="email"
            required
            onChange={() => setError("")}
          />
        </span>
      </label>

      <label className="auth-field" htmlFor="login-password">
        <span>Password</span>
        <span className="auth-password-wrap">
          <img
            className="auth-input-icon"
            src="/figma/dc2e2.svg"
            alt=""
          />
          <input
            id="login-password"
            type={passwordVisible ? "text" : "password"}
            name="password"
            placeholder="Type your password"
            autoComplete="current-password"
            required
            onChange={() => setError("")}
          />
          <button
            className="auth-password-toggle"
            type="button"
            aria-label={passwordVisible ? "Hide password" : "Show password"}
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible((visible) => !visible)}
          >
            <img src="/figma/998c4.svg" alt="" />
          </button>
        </span>
      </label>

      <div className="auth-login-options">
        <label className="auth-remember">
          <input type="checkbox" name="remember" />
          <span>Remember me</span>
        </label>
        <Link href="/forgot-password">Forgot password?</Link>
      </div>

      {error && (
        <p className="auth-form-error" role="alert">
          {error}
        </p>
      )}
      {error.toLowerCase().includes("verify your email") && (
        <p className="auth-switch">
          Need a new verification email? <Link href="/verify-email">Resend it</Link>
        </p>
      )}

      <button className="auth-submit" type="submit" disabled={submitting}>
        {submitting ? "Signing in…" : "Sign In"}
      </button>

      <div className="auth-social-divider">
        <span />
        <span>Or sign in with</span>
        <span />
      </div>
      <div className="auth-social-actions">
        <button
          type="button"
          aria-label="Continue with Google"
          onClick={handleGoogleLogin}
          disabled={submitting || socialSubmitting}
        >
          <img src="/figma/351aa.svg" alt="" />
          <span>Google</span>
        </button>
        <button
          type="button"
          aria-label="Continue with GitHub"
          onClick={handleGithubLogin}
          disabled={submitting || socialSubmitting}
        >
          <img src="/figma/github.svg" alt="" />
          <span>GitHub</span>
        </button>
      </div>

      <div className="auth-switch">
        <span>Don't have an account?</span>
        <Link href={signupHref}>
          Sign Up <img src="/figma/7348c.svg" alt="" />
        </Link>
      </div>
      <p className="auth-legal-copy">
        By continuing, you agree to our <a href="/terms">Terms of Service</a> and{" "}
        <a href="/privacy">Privacy Policy</a>.
      </p>
    </form>
  );
}
