"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { postAuthAction } from "../../lib/auth/auth-api";
import { useToast } from "../ui/ToastProvider";

export default function ForgotPasswordForm() {
  const showToast = useToast();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(0);

  useEffect(() => {
    if (!sent || resendSeconds === 0) return;

    const timer = window.setTimeout(() => {
      setResendSeconds((seconds) => seconds - 1);
    }, 1000);

    return () => window.clearTimeout(timer);
  }, [sent, resendSeconds]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await postAuthAction("forgot-password", { email: email.trim() });
      setSent(true);
      setResendSeconds(30);
      showToast("A password reset link has been sent.", { type: "success" });
    } catch (submitError) {
      const message = submitError instanceof Error
        ? submitError.message
        : "We could not process your request. Please try again.";
      setError(message);
      showToast(message, { type: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleResend() {
    setError("");
    setSubmitting(true);
    try {
      await postAuthAction("forgot-password", { email: email.trim() });
      setResendSeconds(30);
      showToast("A password reset link has been sent.", { type: "success" });
    } catch (submitError) {
      const message = submitError instanceof Error
        ? submitError.message
        : "We could not resend the link. Please try again.";
      setError(message);
      showToast(message, { type: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <div
        className="auth-success-panel auth-success-panel--forgot"
        aria-labelledby="forgot-success-title"
      >
        <span className="auth-success-icon" aria-hidden="true">
          ✓
        </span>
        <h2 id="forgot-success-title" role="status">
          Check your inbox
        </h2>
        <p>
          If an account exists for <strong>{email}</strong>, we’ve sent a secure
          password reset link.
        </p>
        {error && (
          <p className="auth-form-error" role="alert">
            {error}
          </p>
        )}
        <button
          className="auth-success-action auth-success-action--primary"
          type="button"
          onClick={handleResend}
          disabled={resendSeconds > 0 || submitting}
        >
          {submitting
            ? "Sending…"
            : resendSeconds > 0
              ? `Resend reset link (${resendSeconds}s)`
              : "Resend reset link"}
        </button>
        <Link
          className="auth-success-action auth-success-action--secondary"
          href={`/verify-email?email=${encodeURIComponent(email.trim())}`}
        >
          Change Email
        </Link>
        <Link className="auth-success-login" href="/login">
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
            placeholder="Email address"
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
