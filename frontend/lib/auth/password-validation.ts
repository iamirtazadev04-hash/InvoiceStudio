export const PASSWORD_RULES = [
  {
    id: "length",
    label: "8–128 characters",
    test: (password: string) => password.length >= 8 && password.length <= 128,
  },
  {
    id: "uppercase",
    label: "At least one uppercase letter",
    test: (password: string) => /[A-Z]/.test(password),
  },
  {
    id: "lowercase",
    label: "At least one lowercase letter",
    test: (password: string) => /[a-z]/.test(password),
  },
  {
    id: "number",
    label: "At least one number",
    test: (password: string) => /\d/.test(password),
  },
  {
    id: "special",
    label: "At least one special character",
    test: (password: string) => /[^A-Za-z0-9\s]/.test(password),
  },
  {
    id: "spaces",
    label: "No spaces",
    test: (password: string) => !/\s/.test(password),
  },
] as const;

export function passwordMeetsRequirements(password: string): boolean {
  return PASSWORD_RULES.every((rule) => rule.test(password));
}
