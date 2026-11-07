import { createHmac, timingSafeEqual } from "node:crypto";

export const RECOVERY_COOKIE_NAME = "invoice_studio_recovery";
const RECOVERY_WINDOW_SECONDS = 10 * 60;

function signature(userId: string, issuedAt: number, secret: string) {
  return createHmac("sha256", secret)
    .update(`${userId}:${issuedAt}`)
    .digest("base64url");
}

export function createRecoveryProof(userId: string) {
  const secret = process.env.SUPABASE_RECOVERY_COOKIE_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("Recovery cookie signing is not configured.");
  }

  const issuedAt = Math.floor(Date.now() / 1000);
  return `${issuedAt}.${signature(userId, issuedAt, secret)}`;
}

export function hasValidRecoveryProof(value: string | undefined, userId: string) {
  const secret = process.env.SUPABASE_RECOVERY_COOKIE_SECRET;
  if (!secret || secret.length < 32 || !value) return false;

  const [issuedAtText, suppliedSignature, extra] = value.split(".");
  if (!issuedAtText || !suppliedSignature || extra !== undefined || !/^\d+$/.test(issuedAtText)) {
    return false;
  }

  const issuedAt = Number(issuedAtText);
  const now = Math.floor(Date.now() / 1000);
  if (issuedAt > now + 60 || now - issuedAt > RECOVERY_WINDOW_SECONDS) return false;

  const expected = Buffer.from(signature(userId, issuedAt, secret));
  const supplied = Buffer.from(suppliedSignature);
  return expected.length === supplied.length && timingSafeEqual(expected, supplied);
}

export const RECOVERY_COOKIE_MAX_AGE = RECOVERY_WINDOW_SECONDS;
