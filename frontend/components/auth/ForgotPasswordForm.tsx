"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { postAuthAction } from "../../lib/auth/auth-api";
import { emailError } from "../../lib/auth/field-validation";
import { EmailField, FormError, Heading, InboxNotice, SubmitButton } from "./AuthUi";
import styles from "./Auth.module.css";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [checked, setChecked] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);

  async function sendLink() {
    const { message } = await postAuthAction("forgot-password", { email: email.trim() });
    // The server answers 200 with this message when it cannot send any email.
    if (/not configured/i.test(message)) throw new Error("We cannot send emails right now. Please contact support.");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setChecked(true);
    if (emailError(email)) {
      document.getElementById("forgot-email")?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await sendLink();
      setSent(true);
    } catch (submitError) {
      setError(
        submitError instanceof Error ? submitError.message : "We could not process your request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <InboxNotice
        title="Check your inbox"
        resend={sendLink}
        onChangeEmail={() => setSent(false)}
        footer={<>Remember your password? <Link href="/login">Sign in</Link></>}
      >
        If an account exists for <strong>{email.trim()}</strong>, we&apos;ve sent a secure password reset link.
      </InboxNotice>
    );
  }

  return (
    <>
      <Heading title="Forgot password?">
        Enter your email address, and we&apos;ll send you a secure link to reset your password.
      </Heading>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <EmailField
          id="forgot-email"
          value={email}
          error={checked ? emailError(email) : ""}
          onChange={(value) => {
            setEmail(value);
            setChecked(true);
            setError("");
          }}
        />
        <FormError>{error}</FormError>
        <SubmitButton busy={submitting}>{submitting ? "Sending…" : "Send reset link"}</SubmitButton>
        <p className={styles.signin}>
          Remember your password? <Link href="/login">Sign in</Link>
        </p>
      </form>
    </>
  );
}
