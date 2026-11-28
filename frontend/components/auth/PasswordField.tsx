"use client";

import { useState } from "react";

type PasswordFieldProps = {
  id: string;
  label: string;
  name: string;
  value: string;
  placeholder?: string;
  autoComplete: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
};

export default function PasswordField({
  id,
  label,
  name,
  value,
  placeholder,
  autoComplete,
  onChange,
  onFocus,
  onBlur,
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);

  return (
    <label className="auth-field" htmlFor={id}>
      <span>{label}</span>
      <span className="auth-password-wrap">
        <img
          className="auth-input-icon"
          src="/figma/dc2e2.svg"
          alt=""
        />
        <input
          id={id}
          type={visible ? "text" : "password"}
          name={name}
          value={value}
          placeholder={placeholder}
          onChange={(event) => onChange(event.target.value)}
          onFocus={onFocus}
          onBlur={onBlur}
          autoComplete={autoComplete}
          minLength={8}
          maxLength={128}
          required
        />
        <button
          className="auth-password-toggle"
          type="button"
          aria-label={visible ? "Hide password" : "Show password"}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          <img src="/figma/998c4.svg" alt="" />
        </button>
      </span>
    </label>
  );
}
