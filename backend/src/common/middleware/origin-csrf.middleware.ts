import { timingSafeEqual } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';

export const CSRF_COOKIE_NAME = 'invoice_studio_csrf';
const STATE_CHANGING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
const REFRESH_PATH = '/api/v1/auth/refresh';
const CSRF_TOKEN_PATH = '/api/v1/auth/csrf-token';

function isTrustedOrigin(origin: string | undefined, trustedOrigins: ReadonlySet<string>): boolean {
  return typeof origin === 'string' && trustedOrigins.has(origin);
}

function csrfTokenMatches(req: Request): boolean {
  const cookie = req.cookies?.[CSRF_COOKIE_NAME];
  const header = req.get('x-csrf-token');
  if (
    typeof cookie !== 'string' ||
    typeof header !== 'string' ||
    !/^[a-f0-9]{64}$/.test(cookie) ||
    !/^[a-f0-9]{64}$/.test(header)
  ) {
    return false;
  }
  return timingSafeEqual(Buffer.from(cookie, 'hex'), Buffer.from(header, 'hex'));
}

export function createOriginCsrfMiddleware(trustedOrigins: ReadonlySet<string>) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (req.method === 'OPTIONS') {
      next();
      return;
    }

    const origin = req.get('origin');
    const stateChanging = STATE_CHANGING_METHODS.has(req.method.toUpperCase());
    const isRefresh = req.path === REFRESH_PATH;
    const isCsrfBootstrap = req.method === 'GET' && req.path === CSRF_TOKEN_PATH;

    if (
      (stateChanging && origin !== undefined && !isTrustedOrigin(origin, trustedOrigins)) ||
      ((isRefresh || isCsrfBootstrap) && !isTrustedOrigin(origin, trustedOrigins))
    ) {
      res.status(403).json({ statusCode: 403, message: 'Request origin is not allowed' });
      return;
    }

    if (isRefresh && !csrfTokenMatches(req)) {
      res.status(403).json({ statusCode: 403, message: 'CSRF token is missing or invalid' });
      return;
    }

    next();
  };
}
