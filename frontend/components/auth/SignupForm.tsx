"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  getPostLoginRedirect,
  postAuthAction,
  loginAuthUser,
  socialLoginAuthUser,
} from "../../lib/auth/auth-api";
import {
  signInWithGooglePopup,
  signInWithGithubPopup,
  formatFirebaseAuthError,
} from "../../lib/auth/firebase";
import { passwordMeetsRequirements } from "../../lib/auth/password-validation";
import PasswordField from "./PasswordField";
import PasswordRequirements from "./PasswordRequirements";

export default function SignupForm({
  initialEmail = "",
}: {
  initialEmail?: string;
}) {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [socialSubmitting, setSocialSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);
  const oauthPopupPendingRef = useRef(false);
  const popupFocusTimerRef = useRef<number | null>(null);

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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!passwordMeetsRequirements(password)) {
      setError("Please meet every password requirement before continuing.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please agree to the Terms & Policy before continuing.");
      return;
    }

    setSubmitting(true);
    try {
      const regResponse = await postAuthAction("register", {
        fullName: fullName.trim(),
        email: email.trim(),
        organizationName: fullName.trim(),
        password,
      });

      const emailRequired = Boolean(
        regResponse.message &&
          regResponse.message.toLowerCase().includes("check your email"),
      );

      if (emailRequired) {
        setNeedsEmailVerification(true);
        setSubmitted(true);
        return;
      }

      // If auto-verified, attempt direct login for seamless onboarding
      try {
        await loginAuthUser(email.trim(), password);
        router.push(getPostLoginRedirect());
        return;
      } catch {
        setNeedsEmailVerification(false);
        setSubmitted(true);
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not create your account. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleSignup() {
    setError("");
    oauthPopupPendingRef.current = true;
    setSocialSubmitting(true);
    try {
      const googleProfile = await signInWithGooglePopup();
      stopPopupCloseWatch();
      await socialLoginAuthUser(googleProfile.idToken, googleProfile);
      router.push(getPostLoginRedirect());
    } catch (submitError: unknown) {
      const msg = formatFirebaseAuthError(submitError, "Google sign-up failed.");
      if (msg) setError(msg);
    } finally {
      stopPopupCloseWatch();
      setSocialSubmitting(false);
    }
  }

  async function handleGithubSignup() {
    setError("");
    oauthPopupPendingRef.current = true;
    setSocialSubmitting(true);
    try {
      const idToken = await signInWithGithubPopup();
      stopPopupCloseWatch();
      await socialLoginAuthUser(idToken);
      router.push(getPostLoginRedirect());
    } catch (submitError: unknown) {
      const msg = formatFirebaseAuthError(submitError, "GitHub sign-up failed.");
      if (msg) setError(msg);
    } finally {
      stopPopupCloseWatch();
      setSocialSubmitting(false);
    }
  }

  if (submitted) {
    if (needsEmailVerification) {
      return (
        <div className="auth-success-panel" role="status">
          <span className="auth-success-icon" aria-hidden="true">
            📧
          </span>
          <h2>Check your inbox</h2>
          <p>
            We sent a verification link to <strong>{email}</strong>. Please check your email and click the link to activate your account.
          </p>
          <Link className="auth-submit" href={`/verify-email?email=${encodeURIComponent(email)}`}>
            Didn&apos;t get the email? Resend
          </Link>
          <p className="auth-switch">
            Already verified? <Link href="/login">Sign In</Link>
          </p>
        </div>
      );
    }

    return (
      <div className="auth-success-panel" role="status">
        <span className="auth-success-icon" aria-hidden="true">
          🎉
        </span>
        <h2>Account Created Successfully!</h2>
        <p>
          Your account has been created and verified. You can now log in immediately.
        </p>
        <Link className="auth-submit" href="/login">
          Sign In Now
        </Link>
      </div>
    );
  }

  return (
    <form className="auth-form auth-form--signup" onSubmit={handleSubmit}>
      {socialSubmitting && <div className="auth-oauth-backdrop" aria-hidden="true" />}
      <div className="auth-form-row">
        <label className="auth-field" htmlFor="signup-name">
          <span>Full Name</span>
          <span className="auth-input-wrap">
            <svg
              className="auth-input-icon"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="white"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="8" r="4" />
              <path d="M5 21v-1a7 7 0 0 1 14 0v1" />
            </svg>
            <input
              id="signup-name"
              type="text"
              name="fullName"
              value={fullName}
              placeholder="John Doe"
              onChange={(event) => {
                setFullName(event.target.value);
                setError("");
              }}
              autoComplete="name"
              minLength={2}
              maxLength={160}
              pattern=".*\S.*"
              required
            />
          </span>
        </label>

        <label className="auth-field" htmlFor="signup-email">
          <span>Email Address</span>
          <span className="auth-input-wrap">
            <img className="auth-input-icon" src="/figma/1c030.svg" alt="" />
            <input
              id="signup-email"
              type="email"
              name="email"
              value={email}
              placeholder="john@gmail.com"
              onChange={(event) => {
                setEmail(event.target.value);
                setError("");
              }}
              autoComplete="email"
              maxLength={320}
              required
            />
          </span>
        </label>
      </div>

      <PasswordField
        id="signup-password"
        label="Password"
        name="password"
        value={password}
        placeholder="Type your password"
        onChange={(value) => {
          setPassword(value);
          setError("");
        }}
        autoComplete="new-password"
      />

      <div className="auth-password-rules-wrapper">
        <PasswordRequirements password={password} />
      </div>

      <label className="auth-terms">
        <input
          type="checkbox"
          checked={acceptedTerms}
          onChange={(event) => {
            setAcceptedTerms(event.target.checked);
            setError("");
          }}
        />
        <span>I agree with the Terms &amp; Policy</span>
      </label>

      {error && (
        <p className="auth-form-error" role="alert">
          {error}
        </p>
      )}

      <button className="auth-submit" type="submit" disabled={submitting}>
        {submitting ? "Creating account…" : "Create Account"}
      </button>

      <div className="auth-social-divider">
        <span />
        <span>Or sign up with</span>
        <span />
      </div>
      <div className="auth-social-actions">
        <button
          type="button"
          aria-label="Continue with Google"
          onClick={handleGoogleSignup}
          disabled={submitting || socialSubmitting}
        >
          <img src="/figma/351aa.svg" alt="" />
          <span>Google</span>
        </button>
        <button
          type="button"
          aria-label="Continue with GitHub"
          onClick={handleGithubSignup}
          disabled={submitting || socialSubmitting}
        >
          <img src="/figma/github.svg" alt="" />
          <span>GitHub</span>
        </button>
      </div>
      <div className="auth-switch">
        <span>Already have an account?</span>
        <Link href="/login">
          Sign In <img src="/figma/7348c.svg" alt="" />
        </Link>
      </div>
    </form>
  );
}
