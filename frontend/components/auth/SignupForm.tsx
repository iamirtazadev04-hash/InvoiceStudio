"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthLoadingOverlay from "../ui/AuthLoadingOverlay";
import { useToast } from "../ui/ToastProvider";
import { getPostLoginRedirect, loginAuthUser, postAuthAction } from "../../lib/auth/auth-api";
import { emailError, nameError, passwordError } from "../../lib/auth/field-validation";
import {
  EmailField,
  FieldError,
  FormError,
  Heading,
  InboxNotice,
  PasswordInput,
  SocialButtons,
  SubmitButton,
  TrustList,
} from "./AuthUi";
import { useSocialAuth } from "./useSocialAuth";
import styles from "./Auth.module.css";

export default function SignupForm({ initialEmail = "" }: { initialEmail?: string }) {
  const router = useRouter();
  const showToast = useToast();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState("");
  const [checked, setChecked] = useState({ name: false, email: false, password: false });
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsMissing, setTermsMissing] = useState(false);
  const [takenEmail, setTakenEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const signedInRef = useRef(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState<"email-sent" | "email-failed" | null>(null);
  const social = useSocialAuth({
    action: "sign-up",
    onStart: () => setError(""),
    onSuccess: (provider) => {
      showToast(`Your account has been created with ${provider}.`, { type: "success" });
      router.push(getPostLoginRedirect());
    },
    onError: setError,
  });

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setChecked({ name: true, email: true, password: true });
    setTermsMissing(!acceptedTerms);
    const invalidField = nameError(fullName)
      ? "signup-name"
      : emailError(email)
        ? "signup-email"
        : passwordError(password)
          ? "signup-password"
          : acceptedTerms
            ? null
            : "signup-terms";
    if (invalidField) {
      document.getElementById(invalidField)?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const { message } = await postAuthAction("register", {
        fullName: fullName.trim(),
        email: email.trim(),
        organizationName: fullName.trim(),
        password,
      });
      if (/check your email/i.test(message)) {
        setCreated("email-sent");
        return;
      }
      // If auto-verified, attempt direct login for seamless onboarding
      try {
        await loginAuthUser(email.trim(), password);
        showToast("Your account has been created successfully.", { type: "success" });
        signedInRef.current = true;
        router.push(getPostLoginRedirect());
      } catch {
        // The account exists but cannot sign in yet: its verification email was not delivered.
        setCreated("email-failed");
      }
    } catch (submitError) {
      const message =
        submitError instanceof Error ? submitError.message : "We could not create your account. Please try again.";
      if (/email already exists/i.test(message)) {
        setTakenEmail(email.trim());
        document.getElementById("signup-email")?.focus();
      } else {
        setError(message);
      }
    } finally {
      if (!signedInRef.current) setSubmitting(false);
    }
  }

  if (created) {
    const sent = created === "email-sent";
    return (
      <InboxNotice
        title={sent ? "Check your inbox" : "Verify your email"}
        sent={sent}
        resend={() => postAuthAction("resend-verification", { email: email.trim() })}
        footer={<>Already verified? <Link href="/login">Sign in</Link></>}
      >
        {sent ? (
          <>We sent a verification link to <strong>{email.trim()}</strong>. Open it to activate your account.</>
        ) : (
          <>Your account was created, but we could not send the verification email to <strong>{email.trim()}</strong>.</>
        )}
      </InboxNotice>
    );
  }

  const emailTaken = Boolean(takenEmail) && takenEmail === email.trim();
  const fullNameError = checked.name ? nameError(fullName) : "";

  return (
    <>
      <Heading title="Create your account">Create and send professional invoices.</Heading>
      <form className={styles.form} onSubmit={handleSubmit} noValidate>
        {submitting && <AuthLoadingOverlay label="Creating your account…" />}
        {social.pending && <div className={styles.backdrop} aria-hidden="true" />}

        <div className={styles.field}>
          <label className={styles.label} htmlFor="signup-name">Full name</label>
          <span className={styles.control}>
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
              aria-invalid={Boolean(fullNameError)}
              aria-describedby="signup-name-error"
            />
          </span>
          <FieldError id="signup-name-error" message={fullNameError} />
        </div>
        <EmailField
          id="signup-email"
          value={email}
          error={emailTaken ? "This email already has an account." : checked.email ? emailError(email) : ""}
          errorAction={emailTaken && <Link href="/login">Sign in instead</Link>}
          onChange={(value) => {
            setEmail(value);
            setChecked((current) => ({ ...current, email: true }));
            setError("");
          }}
        />
        <PasswordInput
          id="signup-password"
          value={password}
          error={checked.password ? passwordError(password) : ""}
          onChange={(value) => {
            setPassword(value);
            setChecked((current) => ({ ...current, password: true }));
            setError("");
          }}
          autoComplete="new-password"
        />

        <div className={styles.terms}>
          <input
            id="signup-terms"
            type="checkbox"
            checked={acceptedTerms}
            aria-invalid={termsMissing}
            aria-describedby="signup-terms-error"
            onChange={(event) => {
              setAcceptedTerms(event.target.checked);
              setTermsMissing(false);
              setError("");
            }}
          />
          <label htmlFor="signup-terms">
            I agree to the{" "}
            <a href="/terms" target="_blank" rel="noopener">Terms</a>
            {" & "}
            <a href="/privacy-policy" target="_blank" rel="noopener">Privacy Policy</a>
          </label>
        </div>
        <FieldError id="signup-terms-error" message={termsMissing ? "Agree to the terms to create your account." : ""} />

        <FormError>{error}</FormError>
        <SubmitButton busy={submitting}>{submitting ? "Creating account…" : "Create account"}</SubmitButton>
        <SocialButtons label="Or sign up with" disabled={submitting || social.pending} onSelect={social.start} />
        <TrustList />
        <p className={styles.signin}>
          Already have an account? <Link href="/login">Sign in</Link>
        </p>
      </form>
    </>
  );
}
