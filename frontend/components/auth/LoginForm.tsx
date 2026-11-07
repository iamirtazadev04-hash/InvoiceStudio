"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { getSafeNextPath, signInWithOAuth } from "../../lib/auth/oauth";

function safeAuthError(error: unknown) {
  if (error instanceof Error && error.message.startsWith("Supabase is not configured.")) {
    return "Sign-in is temporarily unavailable. Please try again later.";
  }
  if (error instanceof TypeError || (error instanceof Error && /network|fetch/i.test(error.name))) {
    return "We could not reach the sign-in service. Check your connection and try again.";
  }
  return "Unable to sign in with those details. Check your email and password, then try again.";
}

export default function LoginForm() {
  const router = useRouter();
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [socialProvider, setSocialProvider] = useState<"google" | "github" | null>(null);

  useEffect(() => {
    const currentUrl = new URL(window.location.href);
    const callbackError = currentUrl.searchParams.get("authError");
    const passwordReset = currentUrl.searchParams.get("passwordReset") === "1";
    if (callbackError === "callback_failed" || callbackError === "verification_failed") {
      setError("Sign-in could not be completed. Please try again.");
      currentUrl.searchParams.delete("authError");
    }
    if (passwordReset) {
      setNotice("Your password has been updated. Sign in with your new password.");
      currentUrl.searchParams.delete("passwordReset");
    }
    if (callbackError === "callback_failed" || callbackError === "verification_failed" || passwordReset) {
      window.history.replaceState(
        window.history.state,
        "",
        `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`,
      );
    }
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim().toLowerCase();
    const password = String(formData.get("password") ?? "");

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setError("Enter a valid email address.");
      setSubmitting(false);
      return;
    }
    if (!password) {
      setError("Enter your password.");
      setSubmitting(false);
      return;
    }

    try {
      const { error: signInError } = await createSupabaseBrowserClient().auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;
      router.replace(getSafeNextPath());
    } catch (submitError) {
      setError(safeAuthError(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSocialLogin(provider: "google" | "github") {
    setError("");
    setSubmitting(true);
    setSocialProvider(provider);
    try {
      await signInWithOAuth(provider);
    } catch (submitError: unknown) {
      setError(submitError instanceof Error ? submitError.message : "Social sign-in failed.");
    } finally {
      setSubmitting(false);
      setSocialProvider(null);
    }
  }

  return (
    <form className="auth-form" onSubmit={handleSubmit}>
      <label className="auth-field" htmlFor="login-email">
        <span>Email Address</span>
        <span className="auth-input-wrap">
          <img className="auth-input-icon" src="/figma/1c030.svg" alt="" />
          <input
            id="login-email"
            type="email"
            name="email"
            placeholder="john@gmail.com"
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

      {notice && (
        <p className="auth-form-notice" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="auth-form-error" role="alert">
          {error}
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
          aria-label={socialProvider === "google" ? "Redirecting to Google" : "Continue with Google"}
          onClick={() => void handleSocialLogin("google")}
          disabled={submitting}
          aria-busy={socialProvider === "google"}
        >
          <img src="/figma/351aa.svg" alt="" />
        </button>
        <button
          type="button"
          aria-label={socialProvider === "github" ? "Redirecting to GitHub" : "Continue with GitHub"}
          onClick={() => void handleSocialLogin("github")}
          disabled={submitting}
          aria-busy={socialProvider === "github"}
        >
          <img src="/figma/github.svg" alt="" />
        </button>
      </div>

      <div className="auth-switch">
        <span>Don't have an account?</span>
        <Link href="/signup">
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
