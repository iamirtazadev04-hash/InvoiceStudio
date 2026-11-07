"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  useEffect(() => {
    const currentUrl = new URL(window.location.href);
    if (currentUrl.searchParams.get("authError") === "recovery_failed") {
      setError("That reset link is invalid or expired. You can request a new one below.");
      currentUrl.searchParams.delete("authError");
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
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const redirectTo = new URL("/auth/callback?flow=recovery", window.location.origin).toString();
      const { error: resetError } = await createSupabaseBrowserClient().auth.resetPasswordForEmail(
        normalizedEmail,
        { redirectTo },
      );
      if (resetError) {
        // Return the same confirmation for account-specific auth responses.
        setEmail(normalizedEmail);
        setSent(true);
        return;
      }
      setEmail(normalizedEmail);
      setSent(true);
    } catch {
      setError("We could not send a reset link right now. Please try again later.");
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div className="auth-success-panel" role="status">
        <span className="auth-success-icon" aria-hidden="true">
          ✓
        </span>
        <h2>Check your inbox</h2>
        <p>
          If an account exists for <strong>{email}</strong>, we’ve sent a secure
          password reset link.
        </p>
        <Link className="auth-submit" href="/login">
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <form className="auth-form auth-form--request" onSubmit={handleSubmit}>
      <label className="auth-field" htmlFor="forgot-email">
        <span>Email Address</span>
        <span className="auth-input-wrap">
          <img className="auth-input-icon" src="/figma/1c030.svg" alt="" />
          <input
            id="forgot-email"
            type="email"
            name="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError("");
            }}
            placeholder="john@gmail.com"
            autoComplete="email"
            maxLength={320}
            required
          />
        </span>
      </label>
      {error && (
        <p className="auth-form-error" role="alert">
          {error}
        </p>
      )}
      <button className="auth-submit" type="submit" disabled={submitting}>
        {submitting ? "Sending…" : "Send Reset Link"}
      </button>
      <div className="auth-switch">
        <span>Remember your password?</span>
        <Link href="/login">
          Sign In <img src="/figma/7348c.svg" alt="" />
        </Link>
      </div>
    </form>
  );
}
