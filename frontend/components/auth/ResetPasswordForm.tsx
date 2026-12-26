"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { postAuthAction } from "../../lib/auth/auth-api";
import { passwordError } from "../../lib/auth/field-validation";
import { useLinkParams } from "../../lib/auth/useLinkParams";
import { FormError, Heading, PasswordInput, SubmitButton } from "./AuthUi";
import styles from "./Auth.module.css";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [checked, setChecked] = useState({ password: false, confirm: false });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [linkExpired, setLinkExpired] = useState(false);

  useLinkParams((params) => {
    const linkToken = params.get("token") ?? "";
    setToken(linkToken);
    setLinkExpired(!linkToken);
  });

  const confirmError = !confirmPassword
    ? "Enter your new password again."
    : confirmPassword !== password
      ? "Passwords do not match."
      : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setChecked({ password: true, confirm: true });
    const invalidField = passwordError(password) ? "new-password" : confirmError ? "confirm-password" : null;
    if (invalidField) {
      document.getElementById(invalidField)?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await postAuthAction("reset-password", { token, password });
      router.replace("/login?passwordReset=1");
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : "We could not update your password. Please try again.";
      if (/link is invalid or expired/i.test(message)) setLinkExpired(true);
      else setError(message);
      setSubmitting(false);
    }
  }

  if (linkExpired) {
    return (
      <>
        <Heading title="Link expired">
          This reset link is invalid or expired. Request a new one to continue.
        </Heading>
        <div className={styles.form}>
          <Link className={styles.submit} href="/forgot-password">Request a new link</Link>
          <p className={styles.signin}>
            Remember your password? <Link href="/login">Sign in</Link>
          </p>
        </div>
      </>
    );
  }

  return (
    <>
      <Heading title="Reset password">Choose a new secure password to regain access to your account.</Heading>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <PasswordInput
          id="new-password"
          label="New password"
          placeholder="Enter your new password"
          value={password}
          error={checked.password ? passwordError(password) : ""}
          onChange={(value) => {
            setPassword(value);
            setChecked((current) => ({ ...current, password: true }));
            setError("");
          }}
          autoComplete="new-password"
        />
        <PasswordInput
          id="confirm-password"
          label="Confirm new password"
          placeholder="Enter your new password again"
          value={confirmPassword}
          error={checked.confirm ? confirmError : ""}
          onChange={(value) => {
            setConfirmPassword(value);
            setChecked((current) => ({ ...current, confirm: true }));
            setError("");
          }}
          autoComplete="new-password"
        />
        <FormError>{error}</FormError>
        <SubmitButton busy={submitting}>{submitting ? "Saving…" : "Save new password"}</SubmitButton>
        <p className={styles.signin}>
          Link not working? <Link href="/forgot-password">Request a new one</Link>
        </p>
      </form>
    </>
  );
}
