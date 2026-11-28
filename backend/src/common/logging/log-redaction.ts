import { randomUUID } from 'node:crypto';

export const CORRELATION_ID_HEADER = 'x-correlation-id';
const CORRELATION_ID_PATTERN = /^[a-zA-Z0-9._-]{8,64}$/;

const SENSITIVE_KEY_PATTERN =
  /^(password|passwordhash|newpassword|currentpassword|authorization|accesstoken|refreshtoken|idtoken|token|cookie|set-cookie|smtppassword|mailpassword|secret|apikey|api_key|email|fullname|firstname|lastname|phone|phonenumber|address|emailverificationtokenhash|passwordresettokenhash|databaseurl|e2edatabaseurl|datasourceurl)$/i;

const BEARER_PATTERN = /Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi;
const POSTGRES_URI_CREDENTIAL_PATTERN = /(postgres(?:ql)?:\/\/)[^:@/\s]+:[^@/\s]+@/gi;
const EMAIL_PATTERN = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const SECRET_ASSIGNMENT_PATTERN =
  /\b(password|passwd|secret|api[_-]?key|access[_-]?token|refresh[_-]?token|id[_-]?token|cookie|set-cookie)\b\s*([=:])\s*("[^"]*"|'[^']*'|[^\s,;]+)/gi;
const AUTH_HEADER_PATTERN = /\b(authorization)(\s*[:=]\s*)(?:Bearer\s+)?[^\s,;]+/gi;
const JWT_PATTERN = /\b[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g;

export function formatLogEvent(event: Record<string, unknown>): string {
  return JSON.stringify(redactSensitiveData(event));
}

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
    .replace(AUTH_HEADER_PATTERN, '$1$2[REDACTED]')
    .replace(BEARER_PATTERN, 'Bearer [REDACTED]')
    .replace(JWT_PATTERN, '[REDACTED_JWT]')
    .replace(SECRET_ASSIGNMENT_PATTERN, '$1$2[REDACTED]')
    .replace(POSTGRES_URI_CREDENTIAL_PATTERN, '$1[REDACTED]@')
    .replace(EMAIL_PATTERN, '[REDACTED_EMAIL]');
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
