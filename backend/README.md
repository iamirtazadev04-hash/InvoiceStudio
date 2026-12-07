# InvoiceStudio Backend

NestJS REST API using TypeScript, PostgreSQL and Prisma.

## Local setup

1. Use `.env.example` as a reference to configure `.env`; do not overwrite an existing `.env`. Set `DATABASE_URL`, distinct private `JWT_ACCESS_SECRET` and `PUBLIC_INVOICE_TOKEN_SECRET` values, `SMTP_ENCRYPTION_KEY`, and platform SMTP delivery settings. During token-key migration, set `PUBLIC_INVOICE_TOKEN_PREVIOUS_SECRET` to the former signing secret and remove it after the longest existing public-link TTL. Set `APP_PUBLIC_URL` to the frontend origin used in email links, and include each deployed frontend origin in `CORS_ORIGINS`. Set `TRUSTED_PROXIES` only to the actual proxy IPs/CIDRs in front of the API. Swagger is disabled by default; enable it only in approved non-production environments with `ENABLE_SWAGGER=true`. Set `REDIS_URL` to share rate-limit counters across instances; production requires it.
2. Start local services with `docker compose up -d postgres redis`.
3. Install packages and generate Prisma Client:

   ```sh
   npm install
   npm run prisma:generate
   ```

4. Apply the schema and tenant row-level security policies, then seed roles:

   ```sh
   npx prisma migrate dev
   npm run prisma:seed
   ```

5. Start the API with `npm run start` or `npm run start:dev`.

The API is served under `/api/v1`. OpenAPI documentation is available at `/api/docs` only when explicitly enabled outside production. API responses use `Cache-Control: no-store`; JSON is the only parsed request body format. `GET /api/v1/health` checks PostgreSQL connectivity.

## Implemented routes

- `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/refresh`, `POST /auth/logout`, and `GET /auth/me`
- `GET /auth/me/export`, `DELETE /auth/account`, and `POST /auth/switch-organization`
- `GET /organizations`, `GET /organizations/members`, `PATCH /organizations/members/:memberId/role`, `DELETE /organizations/members/:memberId`, and `DELETE /organizations/current/membership`
- `GET|POST /invitations`, `POST /invitations/accept`, and `DELETE /invitations/:id`
- `GET|POST /clients`, `GET|PATCH|DELETE /clients/:id`
- `GET|POST /invoices`, `GET|PATCH|DELETE /invoices/:id`, `PATCH /invoices/:id/status`, `GET /invoices/:id/public-link`, and `DELETE /invoices/:id/public-link`
- `GET /public/invoices/:token`
- `GET|PATCH /settings`, `GET|PATCH /settings/email`, `GET /dashboard/stats`, `GET /notifications`, `PATCH /notifications/read-all`, and `PATCH /notifications/:id/read`
- `GET /health`

Authenticated routes require a bearer access token. Refresh tokens are only issued through the HttpOnly cookie. Invoice status changes to `sent`, `viewed`, and `overdue` are blocked until the corresponding delivery/view/scheduler integration is implemented.

## Implemented API foundation

- Registration creates a user and an owner workspace, then sends a single-use email-verification link. Login is enabled after verification.
- Login, refresh rotation and logout use Argon2id password hashing, a Passport JWT strategy, and an HttpOnly refresh cookie.
- Verification links use hashed tokens that expire after 24 hours. Password-reset links use hashed, single-use tokens that expire after 30 minutes; password reset revokes the user's active sessions.
- Email verification and password-reset emails use branded HTML and plain-text templates sent over SMTP. Keep SMTP credentials in environment variables; production requires SMTP settings and an HTTPS `APP_PUBLIC_URL`.
- Invoice email can use verified per-workspace SMTP settings encrypted with `SMTP_ENCRYPTION_KEY`; invoice replies use the workspace email as `Reply-To`. Account verification and reset mail use platform SMTP.
- Tenant tables are protected by PostgreSQL row-level security policies in addition to organization-scoped application queries. Request transactions set organization/user context; public invoice reads use a signed invoice token.
- Public-link issuance is limited to issued, non-cancelled invoices. Each issuance rotates its version and invalidates earlier links; `DELETE /invoices/:id/public-link` revokes the current link. Public GETs are read-only and do not mark invoices viewed, avoiding scanner/prefetch false positives.
- The application database role must not be a PostgreSQL superuser or have `BYPASSRLS`. Apply migrations with a separate migration role if needed; the application role must remain subject to row-level security.
- Clients, invoices, settings, dashboard data, invitations, notifications and member operations are scoped to the authenticated workspace.
- Account export returns the signed-in user's profile, memberships, sessions and notifications as JSON. Account deletion anonymizes and disables the user while preserving workspace records; workspace ownership must be transferred first.
- Invoice draft creation/editing, status transitions, calculations, and activity records are persisted using Prisma transactions.
- The role/permission baseline is seeded during registration and can also be installed using the Prisma seed script.
- Public invoice GETs do not change invoice status. Delivery/view/scheduler integrations remain separate from this read endpoint.

PDF generation, WhatsApp Cloud API, SMS and Redis-backed jobs are not implemented yet. Rate limiting uses Redis when `REDIS_URL` is set and falls back to per-instance in-memory storage otherwise; production validation requires `REDIS_URL`.

## Docker

```sh
docker build -t invoice-studio-backend .
docker run --env-file .env -p 4000:4000 invoice-studio-backend
```

Run migrations before starting a new deployment:

```sh
docker run --env-file .env invoice-studio-backend npx prisma migrate deploy
```

The image runs `dist/src/app.js`. It does not run migrations or seed data automatically. Set `REDIS_URL` to a reachable Redis instance (use `rediss://` for TLS) and keep SMTP/secret values in environment variables.

## Tests

```sh
npm test -- --runInBand
npm run build
```
