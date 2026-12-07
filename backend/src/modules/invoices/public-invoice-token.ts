import { createHmac, timingSafeEqual } from 'node:crypto';

const TOKEN_SEPARATOR = '.';
const TOKEN_VERSION = 'v3';
const LEGACY_TOKEN_VERSION = 'v2';
const DEFAULT_TTL_SECONDS = 60 * 60 * 24 * 30;
const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret)
    .update(`public-invoice:${payload}`)
    .digest('base64url');
}

export function createPublicInvoiceToken(
  invoiceId: string,
  secret: string,
  ttlSeconds = DEFAULT_TTL_SECONDS,
  nowMs = Date.now(),
  linkVersion = 0,
): string {
  if (!UUID_REGEX.test(invoiceId)) {
    throw new Error('Public invoice tokens require a UUID invoice id');
  }
  if (!Number.isSafeInteger(linkVersion) || linkVersion < 0) {
    throw new Error('Public invoice token version must be a non-negative integer');
  }
  const expiresAt = Math.floor(nowMs / 1000) + ttlSeconds;
  const encodedId = Buffer.from(invoiceId, 'utf8').toString('base64url');
  const signedPayload = [
    TOKEN_VERSION,
    encodedId,
    linkVersion,
    expiresAt,
  ].join(TOKEN_SEPARATOR);
  return `${signedPayload}${TOKEN_SEPARATOR}${sign(signedPayload, secret)}`;
}

export interface PublicInvoiceTokenClaims {
  invoiceId: string;
  linkVersion: number;
}

export function verifyPublicInvoiceTokenClaims(
  token: string,
  secret: string,
  nowMs = Date.now(),
  previousSecret?: string,
): PublicInvoiceTokenClaims | null {
  const parts = token.split(TOKEN_SEPARATOR);
  const version = parts[0];
  let payload: string | undefined;
  let linkVersion = 0;
  let expiresAtRaw: string | undefined;
  let providedSignature: string | undefined;

  if (version === LEGACY_TOKEN_VERSION && parts.length === 4) {
    [, payload, expiresAtRaw, providedSignature] = parts;
  } else if (version === TOKEN_VERSION && parts.length === 5) {
    const rawLinkVersion = parts[2];
    linkVersion = Number(rawLinkVersion);
    if (
      !rawLinkVersion ||
      !Number.isSafeInteger(linkVersion) ||
      linkVersion < 0
    ) {
      return null;
    }
    [, payload, , expiresAtRaw, providedSignature] = parts;
  } else {
    return null;
  }

  if (!payload || !expiresAtRaw || !providedSignature) return null;
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(nowMs / 1000)) {
    return null;
  }

  let invoiceId: string;
  try {
    invoiceId = Buffer.from(payload, 'base64url').toString('utf8');
  } catch {
    return null;
  }
  if (!UUID_REGEX.test(invoiceId)) return null;

  const signedPayload = version === LEGACY_TOKEN_VERSION
    ? `${version}${TOKEN_SEPARATOR}${payload}${TOKEN_SEPARATOR}${expiresAtRaw}`
    : `${version}${TOKEN_SEPARATOR}${payload}${TOKEN_SEPARATOR}${linkVersion}${TOKEN_SEPARATOR}${expiresAtRaw}`;
  const providedBuf = Buffer.from(providedSignature, 'utf8');
  const secrets = [secret, ...(previousSecret ? [previousSecret] : [])];
  const validSignature = secrets.some((candidate) => {
    const expectedBuf = Buffer.from(sign(signedPayload, candidate), 'utf8');
    return providedBuf.length === expectedBuf.length && timingSafeEqual(providedBuf, expectedBuf);
  });
  if (!validSignature) return null;

  return { invoiceId, linkVersion };
}

export function verifyPublicInvoiceToken(
  token: string,
  secret: string,
  nowMs = Date.now(),
  previousSecret?: string,
): string | null {
  return verifyPublicInvoiceTokenClaims(token, secret, nowMs, previousSecret)?.invoiceId ?? null;
}
