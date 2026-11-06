import { PASSWORD_RULES } from "../../lib/auth/password-validation";

type PasswordRequirementsProps = {
  password: string;
};

export default function PasswordRequirements({
  password,
}: PasswordRequirementsProps) {
  return (
    <div className="auth-password-rules" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const valid = password.length > 0 && rule.test(password);
        return (
          <div
            key={rule.id}
            className={`auth-pwd-btn ${valid ? "auth-pwd-btn--active" : "auth-pwd-btn--inactive"}`}
            aria-label={`${rule.label}: ${valid ? "Condition met" : "Condition not met"}`}
          >
            <span className="auth-pwd-btn-icon" aria-hidden="true">
              {valid ? "✓" : "○"}
            </span>
            <span className="auth-pwd-btn-text">{rule.label}</span>
          </div>
        );
      })}
    </div>
  );
}
