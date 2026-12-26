"use client";

import { useEffect, useState, type ReactNode } from "react";
import { emailSuggestion } from "../../lib/auth/field-validation";
import styles from "./Auth.module.css";

/* Building blocks shared by the login, signup, password and email verification pages. */

export function Heading({ title, children }: { title: string; children: ReactNode }) {
  return (
    <>
      <h1 id="auth-title" className={styles.title}>{title}</h1>
      <p className={styles.subtitle}>{children}</p>
    </>
  );
}

export function FieldError({ id, message, children }: { id: string; message: string; children?: ReactNode }) {
  return (
    <span id={id} className={styles.fieldError} aria-live="polite">
      {message}
      {children && <> {children}</>}
    </span>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  return children ? <p className={styles.error} role="alert">{children}</p> : null;
}

type FieldProps = {
  id: string;
  value: string;
  error: string;
  onChange: (value: string) => void;
};

export function EmailField({ id, value, error, onChange, errorAction }: FieldProps & { errorAction?: ReactNode }) {
  const suggestion = emailSuggestion(value);
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>Email address</label>
      <span className={styles.control}>
        <input
          id={id}
          type="email"
          name="email"
          value={value}
          placeholder="Enter your email"
          onChange={(event) => onChange(event.target.value)}
          autoComplete="email"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={320}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-error`}
        />
      </span>
      <FieldError id={`${id}-error`} message={error}>{errorAction}</FieldError>
      {suggestion && (
        <p className={styles.hint}>
          Did you mean{" "}
          <button type="button" onClick={() => onChange(suggestion)}>{suggestion}</button>?
        </p>
      )}
    </div>
  );
}

export function PasswordInput({
  id,
  value,
  error,
  onChange,
  label = "Password",
  placeholder = "Enter your password",
  autoComplete,
}: FieldProps & { label?: string; placeholder?: string; autoComplete: "current-password" | "new-password" }) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  return (
    <div className={styles.field}>
      <label className={styles.label} htmlFor={id}>{label}</label>
      {capsLock && <span className={styles.capsLock} role="status">Caps Lock is on.</span>}
      <span className={styles.control}>
        <input
          id={id}
          type={visible ? "text" : "password"}
          name={id}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => setCapsLock(event.getModifierState("CapsLock"))}
          onKeyUp={(event) => setCapsLock(event.getModifierState("CapsLock"))}
          onBlur={() => setCapsLock(false)}
          autoComplete={autoComplete}
          maxLength={128}
          required
          aria-invalid={Boolean(error)}
          aria-describedby={`${id}-error`}
        />
        <button
          className={styles.toggle}
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            <path d="M2 10c2-3.4 4.7-5 8-5s6 1.6 8 5c-2 3.4-4.7 5-8 5s-6-1.6-8-5Z" />
            <circle cx="10" cy="10" r="2.7" fill="currentColor" stroke="none" />
            {visible && <path d="M3.5 17 16.5 3" strokeLinecap="round" />}
          </svg>
        </button>
      </span>
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

export function SubmitButton({ busy, children }: { busy: boolean; children: ReactNode }) {
  return (
    <button className={styles.submit} type="submit" disabled={busy}>
      {children}
      <svg viewBox="0 0 36 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M1.5 8h32M27 2l7 6-7 6" />
      </svg>
    </button>
  );
}

export function SocialButtons({
  label,
  disabled,
  onSelect,
}: {
  label: string;
  disabled: boolean;
  onSelect: (provider: "Google" | "GitHub") => void;
}) {
  return (
    <>
      <div className={styles.divider}>{label}</div>
      <div className={styles.social}>
        <button type="button" aria-label="Continue with Google" onClick={() => onSelect("Google")} disabled={disabled}>
          <img src="/figma/351aa.svg" alt="" />
          <span>Google</span>
        </button>
        <button type="button" aria-label="Continue with GitHub" onClick={() => onSelect("GitHub")} disabled={disabled}>
          <img className={styles.github} src="/figma/github.svg" alt="" />
          <span>GitHub</span>
        </button>
      </div>
    </>
  );
}

export function TrustList() {
  return (
    <ul className={styles.trust}>
      <li>
        <svg viewBox="0 0 18 20" aria-hidden="true">
          <path d="m9 1.5 8 3v5.2c0 4.3-3 7.3-8 9-5-1.7-8-4.7-8-9V4.5Z" fill="#2f9384" />
          <path d="m5.5 10 2.6 2.6 4.6-5" fill="none" stroke="#fff" strokeWidth="1.8" />
        </svg>
        256-bit SSL encrypted
      </li>
      <li>
        <svg viewBox="0 0 22 22" aria-hidden="true">
          <path d="M6.5 10V6.5a4.5 4.5 0 0 1 9 0V10" fill="none" stroke="#3a4fc4" strokeWidth="2.2" />
          <rect x="3.3" y="9" width="15.4" height="12" rx="2" fill="#3a4fc4" />
        </svg>
        Your data is safe with us
      </li>
    </ul>
  );
}

const RESEND_WAIT = 30;

/** "We emailed you" screen with a resend button that waits between sends. */
export function InboxNotice({
  title,
  children,
  sent = true,
  resend,
  onChangeEmail,
  footer,
}: {
  title: string;
  children: ReactNode;
  /** false when the first email could not be delivered, so it can be sent again at once */
  sent?: boolean;
  resend: () => Promise<unknown>;
  onChangeEmail?: () => void;
  footer: ReactNode;
}) {
  const [wait, setWait] = useState(sent ? RESEND_WAIT : 0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!wait) return;
    const timer = window.setTimeout(() => setWait(wait - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [wait]);

  async function handleResend() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await resend();
      setNotice("A new email is on its way.");
      setWait(RESEND_WAIT);
    } catch (resendError) {
      setError(resendError instanceof Error ? resendError.message : "We could not send the email. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Heading title={title}>{children}</Heading>
      <div className={styles.form}>
        <p className={styles.note} role="status">
          {notice || (sent ? "It can take a few minutes. Check your spam folder too." : "")}
        </p>
        <FormError>{error}</FormError>
        <button className={styles.submit} type="button" onClick={handleResend} disabled={busy || wait > 0}>
          {busy ? "Sending…" : wait > 0 ? `Resend email in ${wait}s` : "Resend email"}
        </button>
        {onChangeEmail && (
          <button className={styles.secondary} type="button" onClick={onChangeEmail}>
            Use a different email
          </button>
        )}
        <p className={styles.signin}>{footer}</p>
      </div>
    </>
  );
}
