import { PASSWORD_RULES } from "./password-validation";

/* Same limits as backend RegisterDto, except that names are also held to letters here. Each function returns "" when the value is fine. */

export function nameError(value: string): string {
  const name = value.trim();
  if (!name) return "Enter your name.";
  if (!/^[\p{L}\p{M}\s.'’-]+$/u.test(name) || !/\p{L}/u.test(name)) {
    return "Name can only contain letters.";
  }
  if (name.length < 2) return "Name must be at least 2 characters.";
  if (name.length > 160) return "Name must be 160 characters or fewer.";
  return "";
}

export function emailError(value: string): string {
  const email = value.trim();
  if (!email) return "Enter your email.";
  if (email.length > 320 || !/^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/.test(email)) {
    return "Enter a valid email, like name@example.com.";
  }
  return "";
}

const DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmil.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "yaho.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
};

/** The address with a common domain typo corrected, or "". A mistyped address never gets its verification email. */
export function emailSuggestion(value: string): string {
  const [name, domain, ...rest] = value.trim().split("@");
  const fixed = domain && !rest.length ? DOMAIN_TYPOS[domain.toLowerCase()] : undefined;
  return name && fixed ? `${name}@${fixed}` : "";
}

const MISSING: Record<(typeof PASSWORD_RULES)[number]["id"], string> = {
  length: "8 to 128 characters",
  uppercase: "an uppercase letter",
  lowercase: "a lowercase letter",
  number: "a number",
  special: "a special character",
  spaces: "no spaces",
};

/** Names only the rules the password still breaks. */
export function passwordError(value: string): string {
  if (!value) return "Enter your password.";
  const missing = PASSWORD_RULES.filter((rule) => !rule.test(value)).map((rule) => MISSING[rule.id]);
  if (!missing.length) return "";
  const last = missing.pop();
  return `Password needs ${missing.length ? `${missing.join(", ")} and ` : ""}${last}.`;
}
