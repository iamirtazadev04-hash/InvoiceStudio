# InvoiceStudio Backend

NestJS REST API using TypeScript, PostgreSQL and Prisma.

## Local setup

1. Use `.env.example` as a reference to configure `.env`; do not overwrite an existing `.env`. Set `DATABASE_URL`, matching PostgreSQL credentials, a private `JWT_ACCESS_SECRET`, and SMTP delivery settings (`MAIL_HOST`, `MAIL_PORT`, `MAIL_FROM`, and optionally `MAIL_USER`/`MAIL_PASSWORD`). Set `APP_PUBLIC_URL` to the frontend origin used in email links, and include each deployed frontend origin in `CORS_ORIGINS`. Set `REDIS_URL` to share rate-limit counters across instances; production requires it.
2. Start local services with `docker compose up -d postgres redis`.
3. Install packages and generate Prisma Client:

   ```sh
   npm install
   npm run prisma:generate
   ```

4. Apply the schema to a local development database and seed roles:

   ```sh
   npx prisma migrate dev
   npm run prisma:seed
   ```

5. Start the API with `npm run start` or `npm run start:dev`.

The API is served under `/api/v1`. OpenAPI documentation is available at `/api/docs` outside production. `GET /api/v1/health` checks PostgreSQL connectivity.

## Implemented routes

- `POST /auth/register`, `POST /auth/verify-email`, `POST /auth/resend-verification`, `POST /auth/login`, `POST /auth/forgot-password`, `POST /auth/reset-password`, `POST /auth/refresh`, `POST /auth/logout`, and `GET /auth/me`
- `GET /organizations`
- `GET|POST /clients`, `GET|PATCH|DELETE /clients/:id`
- `GET|POST /invoices`, `GET|PATCH|DELETE /invoices/:id`, `PATCH /invoices/:id/status`
- `GET /health`

Authenticated routes require a bearer access token. Refresh tokens are only issued through the HttpOnly cookie. Invoice status changes to `sent`, `viewed`, and `overdue` are blocked until the corresponding delivery/view/scheduler integration is implemented.

## Implemented API foundation

- Registration creates a user and an owner workspace, then sends a single-use email-verification link. Login is enabled after verification.
- Login, refresh rotation and logout use Argon2id password hashing, a Passport JWT strategy, and an HttpOnly refresh cookie.
- Verification links use hashed tokens that expire after 24 hours. Password-reset links use hashed, single-use tokens that expire after 30 minutes; password reset revokes the user's active sessions.
- Email verification and password-reset emails use branded HTML and plain-text templates sent over SMTP. Keep SMTP credentials in environment variables; production requires SMTP settings and an HTTPS `APP_PUBLIC_URL`.
- Clients and invoices are always scoped to the authenticated workspace.
- Invoice draft creation/editing, status transitions, calculations, and activity records are persisted using Prisma transactions.
- The role/permission baseline is seeded during registration and can also be installed using the Prisma seed script.
- `sent`, `viewed`, and `overdue` are not exposed as manual status changes; those states require delivery, public-view, or scheduled processing, which are not enabled yet.

PDF generation, WhatsApp Cloud API, SMS, Redis-backed jobs, invitation workflows and organization/member administration beyond listing are not implemented yet. Rate limiting uses Redis when `REDIS_URL` is set and falls back to per-instance in-memory storage otherwise; production validation requires `REDIS_URL`.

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
