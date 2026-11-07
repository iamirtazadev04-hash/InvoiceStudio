"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { postAuthAction } from "../../lib/auth/auth-api";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import { safeInternalPath } from "../../lib/auth/redirect";

export default function VerifyEmailPanel() {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"loading" | "ready" | "verified">(
    "loading",
  );
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [continueTo, setContinueTo] = useState("/dashboard");

  useEffect(() => {
    const currentUrl = new URL(window.location.href);
    const params = currentUrl.searchParams;
    const verificationToken = params.get("token") ?? "";
    const callbackError = params.get("authError");

    if (callbackError === "verification_failed") {
      setMessage("This verification link is invalid or expired. Request a new link and try again.");
      setStatus("ready");
      currentUrl.search = "";
      window.history.replaceState(window.history.state, "", currentUrl.pathname);
      return;
    }

    if (params.get("verified") === "1") {
      const destination = safeInternalPath(params.get("next"), window.location.origin) ?? "/dashboard";
      setContinueTo(destination);
      try {
        createSupabaseBrowserClient().auth.getUser().then(({ data, error }) => {
          if (!error && data.user?.email_confirmed_at) {
            setMessage("Your email has been verified. Your account is ready.");
            setStatus("verified");
          } else {
            setMessage("We could not confirm this verification link. Request a new link and try again.");
            setStatus("ready");
          }
        }).catch(() => {
          setMessage("We could not confirm this verification link. Request a new link and try again.");
          setStatus("ready");
        });
      } catch {
        setMessage("We could not confirm this verification link. Request a new link and try again.");
        setStatus("ready");
      }
      currentUrl.search = "";
      window.history.replaceState(window.history.state, "", currentUrl.pathname);
      return;
    }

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
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        setMessage(
          error instanceof Error
            ? error.message
            : "This verification link is invalid or expired.",
        );
        setStatus("ready");
      });
    return () => controller.abort();
  }, []);

  async function resendVerification(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setSubmitting(true);
    try {
      const result = await postAuthAction("resend-verification", {
        email: email.trim(),
      });
      setMessage(result.message);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "We could not send a new link. Please try again.",
      );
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
        <Link className="auth-submit" href={continueTo}>
          Continue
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
              placeholder="john@gmail.com"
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
