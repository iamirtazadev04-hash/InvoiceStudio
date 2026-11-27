import { randomUUID } from 'node:crypto';

export const CORRELATION_ID_HEADER = 'x-correlation-id';
const CORRELATION_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/;

const SENSITIVE_KEY_PATTERN =
  /^(password|passwordhash|newpassword|currentpassword|authorization|accesstoken|refreshtoken|idtoken|token|cookie|set-cookie|smtppassword|mailpassword|secret|apikey|api_key|emailverificationtokenhash|passwordresettokenhash|databaseurl|e2edatabaseurl|datasourceurl)$/i;

const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const POSTGRES_URI_CREDENTIAL_PATTERN = /(postgres(?:ql)?:\/\/)[^:@/\s]+:[^@/\s]+@/gi;

export function resolveCorrelationId(headerValue: unknown): string {
  const candidate = Array.isArray(headerValue) ? headerValue[0] : headerValue;
  if (typeof candidate === 'string') {
    const trimmed = candidate.trim();
    if (CORRELATION_ID_PATTERN.test(trimmed)) {
      return trimmed;
    }
  }
  return randomUUID();
}

export function sanitizeLogText(value: string): string {
  return value
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(POSTGRES_URI_CREDENTIAL_PATTERN, '$1[REDACTED]@');
}

export function sanitizeUrlPath(url: string): string {
  const [rawPath = '', rawQuery] = url.split('?');
  const safePath = rawPath.replace(
    /(\/public\/invoices\/)[^/]+/i,
    '$1[REDACTED]',
  );
  if (!rawQuery) {
    return safePath;
  }

  const params = new URLSearchParams(rawQuery);
  for (const key of Array.from(params.keys())) {
    if (SENSITIVE_KEY_PATTERN.test(key.replace(/[_-]/g, ''))) {
      params.set(key, '[REDACTED]');
    }
  }
  const query = params.toString();
  return query ? `${safePath}?${query}` : safePath;
}

export function redactSensitiveData(value: unknown, depth = 0): unknown {
  if (depth > 5) return '[TRUNCATED]';
  if (typeof value === 'string') {
    return sanitizeLogText(value);
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactSensitiveData(item, depth + 1));
  }
  if (value !== null && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      const normalizedKey = key.replace(/[_-]/g, '');
      if (SENSITIVE_KEY_PATTERN.test(normalizedKey)) {
        out[key] = '[REDACTED]';
      } else {
        out[key] = redactSensitiveData(entry, depth + 1);
      }
    }
    return out;
  }
  return value;
}
