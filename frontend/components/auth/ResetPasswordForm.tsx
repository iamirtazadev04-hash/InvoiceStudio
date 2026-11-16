"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { postAuthAction } from "../../lib/auth/auth-api";
import { passwordMeetsRequirements } from "../../lib/auth/password-validation";
import PasswordField from "./PasswordField";
import PasswordRequirements from "./PasswordRequirements";

export default function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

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
    setSubmitting(true);
    try {
      await postAuthAction("reset-password", { token, password });
      router.replace("/login?passwordReset=1");
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "We could not update your password. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (!token) {
    return (
      <div className="auth-form auth-form--request">
        <p className="auth-form-error" role="alert">
          This reset link is invalid or expired. Request a new one to continue.
        </p>
        <Link className="auth-submit" href="/login">
          Back to log in
        </Link>
        <Link className="auth-switch" href="/forgot-password">
          Request a new reset link
        </Link>
      </div>
    );
  }

  const showPasswordRequirements = isPasswordFocused || password.length > 0;

  return (
    <form className="auth-form auth-form--compact" onSubmit={handleSubmit}>
      <PasswordField
        id="reset-password"
        label="New password"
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
      {showPasswordRequirements && (
        <div className="auth-password-rules-wrapper">
          <PasswordRequirements password={password} />
        </div>
      )}
      <PasswordField
        id="reset-confirm-password"
        label="Confirm new password"
        name="confirmPassword"
        value={confirmPassword}
        onChange={(value) => {
          setConfirmPassword(value);
          setError("");
        }}
        autoComplete="new-password"
      />
      {error && (
        <p className="auth-form-error" role="alert">
          {error}
        </p>
      )}
      <button className="auth-submit" type="submit" disabled={submitting}>
        {submitting ? "Updating password…" : "Save new password"}
      </button>
      <p className="auth-switch">
        <Link href="/forgot-password">Request another reset link</Link>
      </p>
    </form>
  );
}
