"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { postAuthAction, loginAuthUser } from "../../lib/auth/auth-api";
import { passwordMeetsRequirements } from "../../lib/auth/password-validation";
import PasswordField from "./PasswordField";
import PasswordRequirements from "./PasswordRequirements";

export default function SignupForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);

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
      await postAuthAction("register", {
        fullName: fullName.trim(),
        email: email.trim(),
        organizationName: fullName.trim(),
        password,
      });

      // Auto-login immediately after account creation for seamless onboarding
      try {
        await loginAuthUser(email.trim(), password);
        router.push("/dashboard");
        return;
      } catch {
        // If auto-login fails, show friendly success state with direct login link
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

  if (submitted) {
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
          aria-label="Continue with Google"
          onClick={() => setError("Google sign-in is not configured yet.")}
        >
          <img src="/figma/351aa.svg" alt="" />
        </button>
        <button
          type="button"
          aria-label="Continue with Apple"
          onClick={() => setError("Apple sign-in is not configured yet.")}
        >
          <img src="/figma/3a880.svg" alt="" />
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
