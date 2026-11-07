"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { getSafeNextPath, signInWithOAuth } from "../../lib/auth/oauth";
import { passwordMeetsRequirements } from "../../lib/auth/password-validation";
import { createSupabaseBrowserClient } from "../../lib/supabase/client";
import PasswordField from "./PasswordField";
import PasswordRequirements from "./PasswordRequirements";

function safeSignupError(error: unknown) {
  if (error instanceof Error && error.message.startsWith("Supabase is not configured.")) {
    return "Account creation is temporarily unavailable. Please try again later.";
  }
  if (error instanceof TypeError || (error instanceof Error && /network|fetch/i.test(error.name))) {
    return "We could not reach the account service. Check your connection and try again.";
  }
  return "We could not create your account with those details. Please review them and try again.";
}

export default function SignupForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [socialProvider, setSocialProvider] = useState<"google" | "github" | null>(null);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [needsEmailVerification, setNeedsEmailVerification] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!passwordMeetsRequirements(password)) {
      setError("Please meet every password requirement before continuing.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Your passwords do not match.");
      return;
    }
    if (!acceptedTerms) {
      setError("Please agree to the Terms & Policy before continuing.");
      return;
    }

    const normalizedName = fullName.trim();
    const normalizedEmail = email.trim().toLowerCase();
    if (normalizedName.length < 2 || normalizedName.length > 160) {
      setError("Enter your name using 2 to 160 characters.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signUpError } = await createSupabaseBrowserClient().auth.signUp({
        email: normalizedEmail,
        password,
        options: {
          data: { full_name: normalizedName },
          emailRedirectTo: (() => {
            const verifiedPage = new URL("/verify-email", window.location.origin);
            verifiedPage.searchParams.set("verified", "1");
            verifiedPage.searchParams.set("next", getSafeNextPath());
            const callback = new URL("/auth/callback", window.location.origin);
            callback.searchParams.set("next", `${verifiedPage.pathname}${verifiedPage.search}`);
            return callback.toString();
          })(),
        },
      });
      if (signUpError) throw signUpError;

      setEmail(normalizedEmail);
      if (data.session && data.user?.email_confirmed_at) {
        router.replace("/dashboard");
      } else {
        setNeedsEmailVerification(true);
        setSubmitted(true);
      }
    } catch (submitError) {
      setError(safeSignupError(submitError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSocialSignup(provider: "google" | "github") {
    setError("");
    setSubmitting(true);
    setSocialProvider(provider);
    try {
      await signInWithOAuth(provider);
    } catch (submitError: unknown) {
      setError(submitError instanceof Error ? submitError.message : "Social sign-up failed.");
    } finally {
      setSubmitting(false);
      setSocialProvider(null);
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

  const showPasswordRequirements = isPasswordFocused || password.length > 0;

  return (
    <form className="auth-form auth-form--signup" onSubmit={handleSubmit}>
      <div className="auth-form-row">
        <label className="auth-field" htmlFor="signup-name">
          <span>Full Name</span>
          <input
            id="signup-name"
            type="text"
            name="fullName"
            value={fullName}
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
        onChange={(value) => {
          setPassword(value);
          setError("");
        }}
        onFocus={() => setIsPasswordFocused(true)}
        onBlur={() => setIsPasswordFocused(false)}
        autoComplete="new-password"
      />

      <PasswordField
        id="signup-confirm-password"
        label="Confirm password"
        name="confirmPassword"
        value={confirmPassword}
        onChange={(value) => {
          setConfirmPassword(value);
          setError("");
        }}
        autoComplete="new-password"
      />

      {/* Password requirement buttons — shown when entering password */}
      {showPasswordRequirements && (
        <div className="auth-password-rules-wrapper">
          <PasswordRequirements password={password} />
        </div>
      )}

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
          aria-label={socialProvider === "google" ? "Redirecting to Google" : "Continue with Google"}
          onClick={() => void handleSocialSignup("google")}
          disabled={submitting}
          aria-busy={socialProvider === "google"}
        >
          <img src="/figma/351aa.svg" alt="" />
        </button>
        <button
          type="button"
          aria-label={socialProvider === "github" ? "Redirecting to GitHub" : "Continue with GitHub"}
          onClick={() => void handleSocialSignup("github")}
          disabled={submitting}
          aria-busy={socialProvider === "github"}
        >
          <img src="/figma/github.svg" alt="" />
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
