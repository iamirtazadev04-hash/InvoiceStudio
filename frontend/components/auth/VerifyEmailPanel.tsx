"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { postAuthAction } from "../../lib/auth/auth-api";
import { emailError } from "../../lib/auth/field-validation";
import { EmailField, FormError, Heading, InboxNotice, SubmitButton } from "./AuthUi";
import styles from "./Auth.module.css";

export default function VerifyEmailPanel() {
  const [email, setEmail] = useState("");
  const [checked, setChecked] = useState(false);
  const [status, setStatus] = useState<"loading" | "form" | "sent" | "verified">("loading");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const startedRef = useRef(false);

  useEffect(() => {
    // The token works once, so React's repeated development effect must not send it twice.
    if (startedRef.current) return;
    startedRef.current = true;

    const params = new URLSearchParams(window.location.search);
    const token = params.get("token");
    setEmail(params.get("email") ?? "");
    if (window.location.search) {
      window.history.replaceState(window.history.state, "", window.location.pathname);
    }
    if (!token) {
      setStatus("form");
      return;
    }
    postAuthAction("verify-email", { token })
      .then(() => setStatus("verified"))
      .catch((verifyError: unknown) => {
        setError(verifyError instanceof Error ? verifyError.message : "This verification link is invalid or expired.");
        setStatus("form");
      });
  }, []);

  const sendLink = () => postAuthAction("resend-verification", { email: email.trim() });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setChecked(true);
    if (emailError(email)) {
      document.getElementById("verification-email")?.focus();
      return;
    }
    setSubmitting(true);
    try {
      await sendLink();
      setStatus("sent");
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : "We could not send a new link. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (status === "loading") {
    return <Heading title="Verify your email"><span role="status">Checking your link…</span></Heading>;
  }

  if (status === "verified") {
    return (
      <>
        <Heading title="Email verified"><span role="status">Your account is active. You can sign in now.</span></Heading>
        <div className={styles.form}>
          <Link className={styles.submit} href="/login">Sign in</Link>
        </div>
      </>
    );
  }

  if (status === "sent") {
    return (
      <InboxNotice
        title="Check your inbox"
        resend={sendLink}
        onChangeEmail={() => setStatus("form")}
        footer={<>Already verified? <Link href="/login">Sign in</Link></>}
      >
        If <strong>{email.trim()}</strong> has an account waiting for verification, we&apos;ve sent it a new link.
      </InboxNotice>
    );
  }

  return (
    <>
      <Heading title="Verify your email">Enter your email address and we&apos;ll send you a new verification link.</Heading>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        <EmailField
          id="verification-email"
          value={email}
          error={checked ? emailError(email) : ""}
          onChange={(value) => {
            setEmail(value);
            setChecked(true);
            setError("");
          }}
        />
        <FormError>{error}</FormError>
        <SubmitButton busy={submitting}>{submitting ? "Sending…" : "Send verification link"}</SubmitButton>
        <p className={styles.signin}>
          Already verified? <Link href="/login">Sign in</Link>
        </p>
      </form>
    </>
  );
}
