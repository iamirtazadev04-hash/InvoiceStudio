"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthLoadingOverlay from "../ui/AuthLoadingOverlay";
import { useToast } from "../ui/ToastProvider";
import { getPostLoginRedirect, loginAuthUser } from "../../lib/auth/auth-api";
import { emailError } from "../../lib/auth/field-validation";
import { EmailField, FormError, Heading, PasswordInput, SocialButtons, SubmitButton, TrustList } from "./AuthUi";
import { useSocialAuth } from "./useSocialAuth";
import styles from "./Auth.module.css";

/* "Remember me" keeps only the email address, never the password. */
const REMEMBERED_EMAIL = "xd-login-email";

function readRememberedEmail() {
  try {
    return localStorage.getItem(REMEMBERED_EMAIL) ?? "";
  } catch {
    return "";
  }
}

function saveRememberedEmail(email: string) {
  try {
    if (email) localStorage.setItem(REMEMBERED_EMAIL, email);
    else localStorage.removeItem(REMEMBERED_EMAIL);
  } catch {
    // storage is blocked: signing in still works
  }
}

export default function LoginForm() {
  const router = useRouter();
  const showToast = useToast();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [checked, setChecked] = useState({ email: false, password: false });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const signedInRef = useRef(false);
  const [signupHref, setSignupHref] = useState("/signup");
  const social = useSocialAuth({
    action: "sign-in",
    onStart: () => setError(""),
    onSuccess: (provider) => continueToApp(`You have been signed in with ${provider}.`),
    onError: setError,
  });

  useEffect(() => {
    const remembered = readRememberedEmail();
    if (remembered) {
      setEmail(remembered);
      setRemember(true);
    }
    // Coming back with the browser's Back button must not show the typed password.
    const clearPassword = (event: PageTransitionEvent) => {
      if (event.persisted) setPassword("");
    };
    window.addEventListener("pageshow", clearPassword);
    return () => window.removeEventListener("pageshow", clearPassword);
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

  function continueToApp(message: string) {
    showToast(message, { type: "success", duration: 3500 });
    router.push(getPostLoginRedirect());
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setChecked({ email: true, password: true });
    const invalidField = emailError(email) ? "login-email" : password ? null : "login-password";
    if (invalidField) {
      document.getElementById(invalidField)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      await loginAuthUser(email.trim(), password);
      saveRememberedEmail(remember ? email.trim() : "");
      signedInRef.current = true;
      continueToApp("You have been signed in successfully.");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We could not log you in. Please try again.");
    } finally {
      // After a successful sign-in keep the loader up until the next page replaces this one.
      if (!signedInRef.current) setSubmitting(false);
    }
  }

  return (
    <>
      <Heading title="Welcome back">Sign in to continue to your invoices.</Heading>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {submitting && <AuthLoadingOverlay label="Signing you in…" />}
        {social.pending && <div className={styles.backdrop} aria-hidden="true" />}

        <EmailField
          id="login-email"
          value={email}
          error={checked.email ? emailError(email) : ""}
          onChange={(value) => {
            setEmail(value);
            setChecked((current) => ({ ...current, email: true }));
            setError("");
          }}
        />
        <PasswordInput
          id="login-password"
          value={password}
          error={checked.password && !password ? "Enter your password." : ""}
          onChange={(value) => {
            setPassword(value);
            setError("");
          }}
          autoComplete="current-password"
        />

        <div className={styles.options}>
          <div className={styles.terms}>
            <input
              id="login-remember"
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            <label htmlFor="login-remember">Remember me</label>
          </div>
          <Link href="/forgot-password">Forgot password?</Link>
        </div>

        <FormError>
          {error && (
            <>
              {error}
              {/verify your email/i.test(error) && (
                <> <Link href={`/verify-email?email=${encodeURIComponent(email.trim())}`}>Send a new link</Link></>
              )}
            </>
          )}
        </FormError>
        <SubmitButton busy={submitting}>{submitting ? "Signing in…" : "Sign in"}</SubmitButton>
        <SocialButtons label="Or sign in with" disabled={submitting || social.pending} onSelect={social.start} />
        <TrustList />
        <p className={styles.signin}>
          Don&apos;t have an account? <Link href={signupHref}>Sign up</Link>
        </p>
        <p className={styles.legal}>
          By continuing, you agree to our <a href="/terms">Terms of Service</a> and{" "}
          <a href="/privacy-policy">Privacy Policy</a>.
        </p>
      </form>
    </>
  );
}
