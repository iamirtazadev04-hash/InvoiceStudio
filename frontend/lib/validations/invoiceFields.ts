/** Format rules for the Create Invoice fields. Each check returns a message, or nothing when valid. */

export const INVOICE_NUMBER_EXAMPLE = "INV-26-01";
export function normalizeGeneratedInvoiceNumber(value: string): string {
  return value.trim().replace(/^(INV-\d{2}-\d{2})-\d{4}-\d+$/i, "$1");
}
// Prefix, two-digit year, then a running number. The prefix comes from Settings.
const INVOICE_NUMBER_PATTERN = /^[A-Za-z][A-Za-z0-9-]{0,9}-\d{2}-\d{2,}$/;
// Letters, digits, spaces and everyday punctuation.
const ITEM_NAME_PATTERN = /^[\p{L}\p{M}\p{N} &.,:;'’"()+/#%@!?_–—-]+$/u;

export function invoiceNumberProblem(value: string): string | undefined {
  const number = value.trim();
  if (!number) return "Invoice number is required.";
  if (/^-?[A-Za-z][A-Za-z0-9-]{0,9}-\d{2}-$/.test(number)) return "Enter your invoice number.";
  if (!INVOICE_NUMBER_PATTERN.test(number)) return `Use the format ${INVOICE_NUMBER_EXAMPLE}.`;
  return undefined;
}

export function itemNameProblem(value: string): string | undefined {
  const name = value.trim();
  if (!name) return "Item name is required";
  if (name.length < 2) return "Item name must be at least 2 characters";
  if (!/\p{L}/u.test(name)) return "Item name must include letters";
  if (!ITEM_NAME_PATTERN.test(name)) return "Item name has characters that aren’t allowed";
  return undefined;
}

/** For optional free text: empty is fine, anything else needs words and no markup. */
export function freeTextProblem(value: string, label: string): string | undefined {
  const text = value.trim();
  if (!text) return undefined;
  if (/[<>]/.test(text)) return `${label} can’t contain < or >.`;
  if (!/\p{L}/u.test(text)) return `${label} must include letters.`;
  return undefined;
}

/** True while the text is a plain amount with at most two decimal places. */
export function isTwoDecimalInput(value: string): boolean {
  return /^\d*(\.\d{0,2})?$/.test(value);
}
