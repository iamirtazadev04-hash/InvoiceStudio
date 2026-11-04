import { PASSWORD_RULES } from "../../lib/auth/password-validation";

type PasswordRequirementsProps = {
  password: string;
};

export default function PasswordRequirements({
  password,
}: PasswordRequirementsProps) {
  return (
    <ul className="auth-password-rules" aria-label="Password requirements">
      {PASSWORD_RULES.map((rule) => {
        const valid = password.length > 0 && rule.test(password);
        return (
          <li
            className={valid ? "is-valid" : ""}
            key={rule.id}
            aria-label={`${rule.label}: ${valid ? "met" : "not met"}`}
          >
            <span className="auth-rule-indicator" aria-hidden="true">
              {valid ? "✓" : ""}
            </span>
            {rule.label}
          </li>
        );
      })}
    </ul>
  );
}
