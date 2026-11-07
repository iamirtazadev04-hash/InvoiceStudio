"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { postAuthAction } from "../../lib/auth/auth-api";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await postAuthAction("forgot-password", { email: email.trim() });
      setSent(true);
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not process your request. Please try again.",
      );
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
