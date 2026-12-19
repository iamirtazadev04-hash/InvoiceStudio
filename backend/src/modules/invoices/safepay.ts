import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Safepay hosted checkout, following the Safepay docs (express checkout + webhooks):
 *  1. POST /order/payments/v3/  with header X-SFPY-MERCHANT-SECRET (private secret key) and the public
 *     key as merchant_api_key; the amount is an integer in the lowest denomination (paisa / cents).
 *  2. POST /client/passport/v1/token (same header) for a short-lived token (tbt).
 *  3. Send the payer to the hosted checkout with the tracker and tbt.
 *  Webhooks: header x-sfpy-signature, HMAC-SHA512 (hex) under the endpoint's shared secret.
 */
export type SafepayEnvironment = 'sandbox' | 'production';

const API_BASE: Record<SafepayEnvironment, string> = {
  sandbox: 'https://sandbox.api.getsafepay.com',
  production: 'https://api.getsafepay.com',
};
const CHECKOUT_BASE: Record<SafepayEnvironment, string> = {
  sandbox: 'https://sandbox.api.getsafepay.com/checkout',
  production: 'https://getsafepay.com/checkout',
};

export const SAFEPAY_CURRENCIES = new Set(['PKR', 'USD']);

export interface SafepayCredentials {
  environment: SafepayEnvironment;
  /** Public API key ("sec_..."), sent as merchant_api_key. */
  publicKey: string;
  /** Private API secret key, sent only in the X-SFPY-MERCHANT-SECRET header. */
  secretKey: string;
}

async function safepayPost(
  credentials: SafepayCredentials,
  path: string,
  body: unknown,
  fetchImpl: typeof fetch,
): Promise<{ ok: boolean; status: number; payload: unknown }> {
  const response = await fetchImpl(`${API_BASE[credentials.environment]}${path}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-SFPY-MERCHANT-SECRET': credentials.secretKey,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(10_000),
  });
  return { ok: response.ok, status: response.status, payload: await response.json().catch(() => null) };
}

/** Creates the payment session (tracker) and a short-lived checkout token for it. */
export async function createSafepaySession(
  args: { credentials: SafepayCredentials; amountMinor: number; currency: string; orderId: string },
  fetchImpl: typeof fetch = fetch,
): Promise<{ tracker: string; tbt: string }> {
  const created = await safepayPost(
    args.credentials,
    '/order/payments/v3/',
    {
      merchant_api_key: args.credentials.publicKey,
      intent: 'CYBERSOURCE',
      mode: 'payment',
      entry_mode: 'raw',
      currency: args.currency,
      amount: args.amountMinor,
      metadata: { source: 'hosted', order_id: args.orderId },
      include_fees: false,
    },
    fetchImpl,
  );
  const tracker = (created.payload as { data?: { tracker?: { token?: unknown } } } | null)?.data?.tracker?.token;
  if (!created.ok || typeof tracker !== 'string' || !tracker) {
    throw new Error(`Safepay tracker creation failed (HTTP ${created.status})`);
  }

  const passport = await safepayPost(args.credentials, '/client/passport/v1/token', {}, fetchImpl);
  const tbt = (passport.payload as { data?: unknown } | null)?.data;
  if (!passport.ok || typeof tbt !== 'string' || !tbt) {
    throw new Error(`Safepay checkout token failed (HTTP ${passport.status})`);
  }
  return { tracker, tbt };
}

export function buildSafepayCheckoutUrl(args: {
  environment: SafepayEnvironment;
  tracker: string;
  tbt: string;
  orderId: string;
  redirectUrl: string;
  cancelUrl: string;
}): string {
  const params = new URLSearchParams({
    beacon: args.tracker,
    tbt: args.tbt,
    cancel_url: args.cancelUrl,
    env: args.environment,
    order_id: args.orderId,
    redirect_url: args.redirectUrl,
    source: 'hosted',
  });
  return `${CHECKOUT_BASE[args.environment]}/pay?${params.toString()}`;
}

function signatureMatches(payload: unknown, signature: string, secret: string): boolean {
  const expected = createHmac('sha512', secret).update(Buffer.from(JSON.stringify(payload))).digest();
  const received = Buffer.from(signature, 'hex');
  return received.length === expected.length && timingSafeEqual(received, expected);
}

/**
 * Safepay signs the JSON of the event; the docs and SDK differ on whether that is `data` or the whole
 * body, so either is accepted. Both are keyed by the shared secret, so a forged event still fails.
 */
export function verifySafepayWebhook(body: unknown, signature: unknown, secret: string): boolean {
  if (!secret || typeof signature !== 'string' || !/^[a-f0-9]{128}$/i.test(signature)) {
    return false;
  }
  if (typeof body !== 'object' || body === null) return false;
  const { data } = body as { data?: unknown };
  return (data !== undefined && signatureMatches(data, signature, secret)) || signatureMatches(body, signature, secret);
}

type Json = Record<string, unknown>;
const isRecord = (value: unknown): value is Json => typeof value === 'object' && value !== null;

/** Tracker token from a webhook body (data.tracker is the token, or an object holding it). */
export function webhookTracker(body: unknown): string | null {
  const data = isRecord(body) && isRecord(body.data) ? body.data : null;
  if (!data) return null;
  const candidate = isRecord(data.tracker) ? data.tracker.token : data.tracker;
  return typeof candidate === 'string' && candidate.length > 0 && candidate.length <= 128 ? candidate : null;
}

/** order_id we put in the session metadata, echoed back by Safepay. */
export function webhookOrderId(body: unknown): string | null {
  const data = isRecord(body) && isRecord(body.data) ? body.data : null;
  const metadata = data && isRecord(data.metadata) ? data.metadata : null;
  return typeof metadata?.order_id === 'string' ? metadata.order_id : null;
}

/** True only for a payment.succeeded event whose tracker has ended (paid), per the Safepay docs. */
export function webhookReportsPaid(body: unknown): boolean {
  if (!isRecord(body) || !isRecord(body.data)) return false;
  if (body.type !== 'payment.succeeded') return false;
  const state = body.data.state;
  return state === undefined || state === 'TRACKER_ENDED' || state === 'PAID';
}
