"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthLoadingOverlay from "../ui/AuthLoadingOverlay";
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
import { emailError, nameError, passwordError } from "../../lib/auth/signup-validation";
import styles from "./SignupPage.module.css";
import { useToast } from "../ui/ToastProvider";

export default function SignupForm({
  initialEmail = "",
}: {
  initialEmail?: string;
}) {
  const router = useRouter();
  const showToast = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [checked, setChecked] = useState({ name: false, email: false, password: false });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const signedInRef = useRef(false);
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

    setChecked({ name: true, email: true, password: true });
    const invalidField = nameError(fullName)
      ? "signup-name"
      : emailError(email)
        ? "signup-email"
        : passwordError(password)
          ? "signup-password"
          : null;
    if (invalidField) {
      document.getElementById(invalidField)?.focus();
      return;
    }
    if (!acceptedTerms) {
      const message = "Please agree to the Terms & Policy before continuing.";
      setError(message);
      showToast("Please agree to the Terms & Policy.", { type: "warning" });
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
        showToast("Account created. Check your email to verify.", { type: "success" });
        return;
      }

      // If auto-verified, attempt direct login for seamless onboarding
      try {
        await loginAuthUser(email.trim(), password);
        showToast("Your account has been created successfully.", { type: "success" });
        signedInRef.current = true;
        router.push(getPostLoginRedirect());
        return;
      } catch {
        setNeedsEmailVerification(false);
        setSubmitted(true);
        showToast("Account created. Please sign in.", { type: "success" });
      }
    } catch (submitError) {
      const message = submitError instanceof Error
        ? submitError.message
        : "We could not create your account. Please try again.";
      setError(message);
      showToast(message, { type: "error" });
    } finally {
      if (!signedInRef.current) setSubmitting(false);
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
      showToast("Your account has been created with Google.", { type: "success" });
      router.push(getPostLoginRedirect());
    } catch (submitError: unknown) {
      const message =
        submitError instanceof Error ? submitError.message : String(submitError);
      if (
        (submitError as { code?: string } | null)?.code ===
          "account-exists-with-different-credential" ||
        /already exists/i.test(message)
      ) {
        const msg = "This account already exists. Please sign in instead.";
        setError(msg);
        showToast(msg, { type: "error" });
        return;
      }
      const msg = formatFirebaseAuthError(submitError, "Google sign-up failed.");
      if (msg) {
        setError(msg);
        showToast(msg, { type: "error" });
      }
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
      showToast("Your account has been created with GitHub.", { type: "success" });
      router.push(getPostLoginRedirect());
    } catch (submitError: unknown) {
      const message =
        submitError instanceof Error ? submitError.message : String(submitError);
      if (
        (submitError as { code?: string } | null)?.code ===
          "account-exists-with-different-credential" ||
        /already exists/i.test(message)
      ) {
        const msg = "This account already exists. Please sign in instead.";
        setError(msg);
        showToast(msg, { type: "error" });
        return;
      }
      const msg = formatFirebaseAuthError(submitError, "GitHub sign-up failed.");
      if (msg) {
        setError(msg);
        showToast(msg, { type: "error" });
      }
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

  const fieldErrors = {
    name: checked.name ? nameError(fullName) : "",
    email: checked.email ? emailError(email) : "",
    password: checked.password ? passwordError(password) : "",
  };

  return (
    <form
      className={styles.form}
      onSubmit={handleSubmit}
      noValidate
    >
      {submitting && <AuthLoadingOverlay label="Creating your account…" />}
      {socialSubmitting && <div className="auth-oauth-backdrop" aria-hidden="true" />}

      <div className={styles.field}>
        <label className={styles.label} htmlFor="signup-name">Full name</label>
        <span className={styles.control}>
          <svg className={styles.icon} viewBox="0 0 22 22" fill="#2f9384" aria-hidden="true">
            <circle cx="11" cy="6.5" r="4" />
            <path d="M3 19.500c0-4.5 3-7.3 8-7.300s8 2.8 8 7.300Z" />
          </svg>
          <input
            id="signup-name"
            type="text"
            name="fullName"
            value={fullName}
            placeholder="Enter your name"
            onChange={(event) => {
              setFullName(event.target.value);
              setChecked((current) => ({ ...current, name: true }));
              setError("");
            }}
            autoComplete="name"
            maxLength={160}
            required
            aria-invalid={Boolean(fieldErrors.name)}
            aria-describedby="signup-name-error"
          />
        </span>
        <FieldError id="signup-name-error" message={fieldErrors.name} />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="signup-email">Email address</label>
        <span className={styles.control}>
          <svg className={styles.icon} viewBox="0 0 22 22" aria-hidden="true">
            <rect x="1.7" y="4" width="18.6" height="14.5" rx="2.5" fill="#e8743b" />
            <path d="m3 6 8 6 8-6" fill="none" stroke="#fff" strokeWidth="1.7" />
          </svg>
          <input
            id="signup-email"
            type="email"
            name="email"
            value={email}
            placeholder="Enter your email"
            onChange={(event) => {
              setEmail(event.target.value);
              setChecked((current) => ({ ...current, email: true }));
              setError("");
            }}
            autoComplete="email"
            maxLength={320}
            required
            aria-invalid={Boolean(fieldErrors.email)}
            aria-describedby="signup-email-error"
          />
        </span>
        <FieldError id="signup-email-error" message={fieldErrors.email} />
      </div>

      <div className={styles.field}>
        <label className={styles.label} htmlFor="signup-password">Password</label>
        <span className={styles.control}>
          <LockIcon className={styles.icon} keyhole />
          <input
            id="signup-password"
            type={passwordVisible ? "text" : "password"}
            name="password"
            value={password}
            placeholder="Enter your password"
            onChange={(event) => {
              setPassword(event.target.value);
              setChecked((current) => ({ ...current, password: true }));
              setError("");
            }}
            autoComplete="new-password"
            maxLength={128}
            required
            aria-invalid={Boolean(fieldErrors.password)}
            aria-describedby="signup-password-error"
          />
          <button
            className={styles.toggle}
            type="button"
            aria-label={passwordVisible ? "Hide password" : "Show password"}
            aria-pressed={passwordVisible}
            onClick={() => setPasswordVisible((current) => !current)}
          >
            <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <path d="M2 10c2-3.4 4.700-5 8-5s6 1.6 8 5c-2 3.400-4.7 5-8 5s-6-1.600-8-5Z" />
              <circle cx="10" cy="10" r="2.7" fill="currentColor" stroke="none" />
              {passwordVisible && <path d="M3.5 17 16.5 3" strokeLinecap="round" />}
            </svg>
          </button>
        </span>
        <FieldError id="signup-password-error" message={fieldErrors.password} />
      </div>

      <div className={styles.terms}>
        <input
          id="signup-terms"
          type="checkbox"
          checked={acceptedTerms}
          onChange={(event) => {
            setAcceptedTerms(event.target.checked);
            setError("");
          }}
        />
        <label htmlFor="signup-terms">
          I agree to the{" "}
          <a href="/terms" target="_blank" rel="noopener">Terms &amp; Policy</a>
        </label>
      </div>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      <button className={styles.submit} type="submit" disabled={submitting}>
        {submitting ? "Creating account…" : "Create account"}
        <svg viewBox="0 0 36 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M1.5 8h32M27 2l7 6-7 6" />
        </svg>
      </button>

      <div className={styles.divider}>Or sign up with</div>
      <div className={styles.social}>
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
          <img className={styles.github} src="/figma/github.svg" alt="" />
          <span>GitHub</span>
        </button>
      </div>

      <ul className={styles.trust}>
        <li>
          <svg viewBox="0 0 18 20" aria-hidden="true">
            <path d="m9 1.5 8 3v5.200c0 4.300-3 7.300-8 9-5-1.700-8-4.700-8-9V4.500Z" fill="#2f9384" />
            <path d="m5.5 10 2.6 2.6 4.600-5" fill="none" stroke="#fff" strokeWidth="1.8" />
          </svg>
          256-bit SSL encrypted
        </li>
        <li>
          <LockIcon />
          Your data is safe with us
        </li>
      </ul>

      <p className={styles.signin}>
        Already have an account? <Link href="/login">Sign in</Link>
      </p>
    </form>
  );
}

function FieldError({ id, message }: { id: string; message: string }) {
  return (
    <span id={id} className={styles.fieldError} aria-live="polite">
      {message}
    </span>
  );
}

function LockIcon({ className, keyhole = false }: { className?: string; keyhole?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 22 22" aria-hidden="true">
      <path d="M6.5 10V6.500a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="#3a4fc4" strokeWidth="2.2" />
      <rect x="3.3" y="9" width="15.4" height="12" rx="2" fill="#3a4fc4" />
      {keyhole && <path d="M11 13v4" stroke="#fff" strokeWidth="2" strokeLinecap="round" />}
    </svg>
  );
}
