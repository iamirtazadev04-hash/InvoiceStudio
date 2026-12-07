"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { postAuthAction } from "../../lib/auth/auth-api";
import { useToast } from "../ui/ToastProvider";

export default function VerifyEmailPanel() {
  const showToast = useToast();
  const [token, setToken] = useState("");
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "verified">(
    "loading",
  );
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verificationToken = params.get("token") ?? "";
    const initialEmail = params.get("email") ?? "";
    setToken(verificationToken);
    setEmail(initialEmail);
    if (window.location.search) {
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname,
      );
    }
    if (!verificationToken) {
      setStatus("ready");
      return;
    }

    const controller = new AbortController();
    postAuthAction(
      "verify-email",
      { token: verificationToken },
      controller.signal,
    )
      .then((result) => {
        setMessage(result.message);
        setStatus("verified");
        showToast("Your email has been verified successfully.", { type: "success" });
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage(
          error instanceof Error
            ? error.message
            : "This verification link is invalid or expired.",
        );
        showToast(
          error instanceof Error ? error.message : "This verification link is invalid or expired.",
          { type: "error" },
        );
        setStatus("ready");
      });
    return () => controller.abort();
  }, [showToast]);

  async function resendVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    try {
      const result = await postAuthAction("resend-verification", {
        email: email.trim(),
      });
      setMessage(result.message);
      showToast("A verification email has been sent.", { type: "success" });
    } catch (error) {
      const errorMessage = error instanceof Error
        ? error.message
        : "We could not send a new link. Please try again.";
      setMessage(errorMessage);
      showToast(errorMessage, { type: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading") {
    return (
      <p className="auth-form-notice" role="status" aria-live="polite">
        Verifying your email…
      </p>
    );
  }

  if (status === "verified") {
    return (
      <div className="auth-success-panel" role="status">
        <span className="auth-success-icon" aria-hidden="true">
          ✓
        </span>
        <h2>Email verified</h2>
        <p>{message}</p>
        <Link className="auth-submit" href="/login">
          Continue to log in
        </Link>
      </div>
    );
  }

  return (
    <>
      {message && (
        <p className="auth-form-error" role="alert">
          {message}
        </p>
      )}
      <form
        className="auth-form auth-form--request"
        onSubmit={resendVerification}
      >
        <label className="auth-field" htmlFor="verification-email">
          <span>Email Address</span>
          <span className="auth-input-wrap">
            <img className="auth-input-icon" src="/figma/1c030.svg" alt="" />
            <input
              id="verification-email"
              type="email"
              name="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="Email address"
              autoComplete="email"
              maxLength={320}
              required
            />
          </span>
        </label>
        <button
          className="auth-submit"
          type="submit"
          disabled={submitting}
        >
          {submitting ? "Sending…" : "Send verification link"}
        </button>
      </form>
    </>
  );
}
