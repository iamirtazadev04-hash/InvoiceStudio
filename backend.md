# Backend Workflow

## 1. Backend Goal
- Provide a multi-tenant REST API for creating, calculating, persisting, and delivering accurate branded invoices.
- Enforce organization-scoped data isolation and server-side RBAC across users, clients, invoices, and settings.
- Use Prisma Decimal arithmetic (half-even rounding) for reliable line items, discounts, taxes, shipping, and deposits.
- Deliver invoices and auth notifications via Nodemailer SMTP, WhatsApp deep links, and secure public invoice tokens.

---

## 2. Tech Stack
- **Language:** TypeScript
- **Framework:** NestJS (REST API under `/api/v1`)
- **Database & ORM:** PostgreSQL + Prisma
- **Auth Method:** Argon2id password hashing + short-lived JWT access tokens + rotating HttpOnly `SameSite=Strict` refresh-token cookies (+ Firebase social ID token verification)
- **Email:** Nodemailer (SMTP with AES-256-GCM encrypted workspace credentials)
- **Test Tools:** Jest (unit + e2e via `jest.config.ts` / `jest.e2e.config.ts`) and Postman

---

## 3. Folder Structure
```text
backend/
├── prisma/
│   ├── schema.prisma          # PostgreSQL data models and relations
│   ├── seed.ts                # Initial roles and baseline seed data
│   └── migrations/            # Versioned SQL migration history
├── src/
│   ├── main.ts                # Application bootstrap entry point
│   ├── app.module.ts          # Root NestJS module wiring
│   ├── app-setup.ts           # Global pipes, CORS, Helmet, Swagger, filters
│   ├── common/
│   │   ├── constants/         # Role, permission, and status constants
│   │   ├── decorators/        # Current-user and permission decorators
│   │   ├── filters/           # Global exception filter (safe error responses)
│   │   └── guards/            # JWT auth, role, and organization guards
│   ├── config/                # Env validation and typed configuration modules
│   ├── database/              # PrismaModule and PrismaService lifecycle
│   └── modules/
│       ├── health/            # Liveness and PostgreSQL readiness check
│       ├── auth/              # Register, login, refresh, logout, social & password recovery
│       ├── organizations/     # Workspace profile, branding, and membership checks
│       ├── invitations/       # Organization member invitations
│       ├── clients/           # Organization-scoped client CRUD and search
│       ├── invoices/          # Invoice CRUD, Decimal calculator, numbering, PDF/forward
│       ├── dashboard/         # Aggregated invoice metrics and recent activity
│       ├── settings/          # Workspace invoice and SMTP configuration
│       └── notifications/     # In-app and delivery notification records
└── test/                      # E2E test setup and application test harness
```

---

## 4. Endpoints

| Method | Path | Purpose | Input | Output | Auth Required? |
|---|---|---|---|---|---|
| `GET` | `/api/v1/health` | Check API and DB health | None | `{ status, dependencies: { postgres } }` | No |
| `POST` | `/api/v1/auth/register` | Register user & owner workspace | `{ fullName, email, password, organizationName }` | `{ user, message }` | No |
| `POST` | `/api/v1/auth/verify-email` | Verify user email address | `{ token }` | `{ message }` | No |
| `POST` | `/api/v1/auth/resend-verification` | Resend email verification link | `{ email }` | `{ message }` | No |
| `POST` | `/api/v1/auth/forgot-password` | Request password reset email | `{ email }` | `{ message }` | No |
| `POST` | `/api/v1/auth/reset-password` | Reset password with token | `{ token, newPassword }` | `{ message }` | No |
| `POST` | `/api/v1/auth/login` | Authenticate user & issue tokens | `{ email, password }` | `{ accessToken, user }` + refresh cookie | No |
| `POST` | `/api/v1/auth/social-login` | Verify Google/GitHub Firebase token | `{ idToken }` | `{ accessToken, user }` + refresh cookie | No |
| `POST` | `/api/v1/auth/refresh` | Rotate refresh token & issue JWT | HttpOnly refresh cookie | `{ accessToken }` | Cookie |
| `POST` | `/api/v1/auth/logout` | Revoke active session | Refresh cookie / JWT | `{ success }` | Yes |
| `GET` | `/api/v1/auth/me` | Get authenticated user profile | Bearer JWT | `{ user, organizations }` | Yes |
| `GET` | `/api/v1/organizations` | List user's organizations | Bearer JWT | `{ items }` | Yes |
| `PATCH` | `/api/v1/organizations/branding` | Update active workspace branding | Branding DTO | `{ organization }` | Yes (Owner/Admin) |
| `PATCH` | `/api/v1/organizations/:id` | Update organization profile | Organization DTO | `{ organization }` | Yes (Owner/Admin) |
| `GET` | `/api/v1/dashboard/stats` | Get invoice & revenue summary metrics | Bearer JWT | `{ stats }` | Yes |
| `GET` | `/api/v1/clients` | List/search organization clients | Query: `search, page, limit` | `{ items, total }` | Yes |
| `POST` | `/api/v1/clients` | Create organization client | `{ name, email, phone, company, ... }` | `{ client }` | Yes |
| `GET` | `/api/v1/clients/:id` | Get single client | Path `id` | `{ client }` | Yes |
| `PATCH` | `/api/v1/clients/:id` | Update client details | Partial client DTO | `{ client }` | Yes |
| `DELETE` | `/api/v1/clients/:id` | Soft-delete/archive client | Path `id` | `{ success }` | Yes |
| `GET` | `/api/v1/invoices` | List/filter organization invoices | Query: `status, search, page, limit` | `{ items, total }` | Yes |
| `POST` | `/api/v1/invoices` | Create draft invoice & calculate totals | `{ clientId, items, tax, discount, ... }` | `{ invoice }` | Yes |
| `GET` | `/api/v1/invoices/next-number` | Preview next invoice number | Bearer JWT | `{ invoiceNumber }` | Yes |
| `GET` | `/api/v1/invoices/:id` | Fetch single invoice with items | Path `id` | `{ invoice }` | Yes |
| `PATCH` | `/api/v1/invoices/:id` | Update draft invoice & recalculate | Partial invoice DTO | `{ invoice }` | Yes |
| `PATCH` | `/api/v1/invoices/:id/status` | Transition invoice status | `{ status }` | `{ invoice }` | Yes |
| `DELETE` | `/api/v1/invoices/:id` | Delete/void draft invoice | Path `id` | `{ success }` | Yes |
| `GET` | `/api/v1/settings` | Read workspace & email settings | Bearer JWT | `{ settings }` (redacted secrets) | Yes (Owner/Admin) |
| `PATCH` | `/api/v1/settings` | Update workspace & SMTP settings | Settings DTO | `{ settings }` | Yes (Owner/Admin) |
| `GET` | `/api/v1/notifications` | List workspace/user notifications | Bearer JWT | `{ items }` | Yes |
| `PATCH` | `/api/v1/notifications/read-all` | Mark all notifications as read | Bearer JWT | `{ updated }` | Yes |
| `PATCH` | `/api/v1/notifications/:id/read` | Mark single notification as read | Path `id` | `{ notification }` | Yes |

*(Note: `invitations` module currently has no controller routes implemented yet.)*

---

## 5. Build Workflow
1. **Context**
   - Review `context.md` rules, tenant isolation constraints, and unresolved schema/API decisions.
   - **Done when:** All domain rules, roles, and calculation formulas are confirmed.
2. **Setup**
   - Configure PostgreSQL, `.env`, Prisma schema/migrations, and NestJS module skeleton.
   - **Done when:** `npx prisma migrate deploy` succeeds and `GET /api/v1/health` returns `200`.
3. **Basic Security**
   - Wire `.env` validation, global DTO `ValidationPipe`, Argon2id hashing, CORS allow-list, and global exception filter.
   - **Done when:** Invalid payloads return `400` and unhandled errors never leak stack traces.
4. **Endpoints**
   - Implement modules in order: `auth` -> `organizations` -> `clients` -> `invoices` -> `settings` -> `public/delivery`.
   - **Done when:** Every route enforces organization membership, RBAC, and DTO validation.
5. **Tests**
   - Write Jest unit/e2e tests and run Postman request suites for every endpoint.
   - **Done when:** All unit, integration, and Postman cases (valid, invalid, empty, no-auth) pass.
6. **Bug Fixes**
   - Run the Bug Fix Loop for any failing test or edge case.
   - **Done when:** All tests pass with zero skipped assertions.
7. **Advanced Security**
   - Enable throttling/rate limits, review JWT/cookie lifecycle, run `npm audit`, and verify structured logging.
   - **Done when:** Security checklist passes and no secrets appear in logs or responses.
8. **Deploy**
   - Complete the Deploy Checklist, run migrations, and verify production health/logs.
   - **Done when:** Live `/api/v1/health` returns `200` over HTTPS with backups and monitoring active.

---

## 6. Basic Security
- **Secrets & Git:** Store secrets only in `.env` (never commit `.env`); keep `.env`, keys, and `dist/` in `.gitignore`.
- **Input Validation:** Apply global NestJS `ValidationPipe` (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`) with class-validator DTOs on every endpoint.
- **Password Hashing:** Hash all passwords with Argon2id; never store or log plaintext passwords.
- **CORS Config:** Restrict origins to approved frontend domains with `credentials: true` for HttpOnly cookies.
- **Safe Error Messages:** Use a centralized exception filter returning sanitized status codes/messages without stack traces or internal DB details.

---

## 7. Testing Plan

### Postman (Per Endpoint)
Test each endpoint with 4 request variants:
- **Valid input:** Expected `200`/`201` response and persisted DB state.
- **Invalid input:** Malformed types, negative amounts, bad emails -> `400` validation error.
- **Empty input:** `{}` or missing required fields -> `400` validation error.
- **No auth:** Missing/expired JWT or wrong-organization record ID -> `401`/`403`/`404`.

### Automated Tests (Jest)
- **Tool:** Jest (`npm test` for unit tests, `jest.e2e.config.ts` for HTTP integration).
- **Routes & logic to cover first:**
  1. `invoices` Decimal calculator (discounts, tax, shipping, deposit bounds, half-even rounding).
  2. `auth` (`/register`, `/login`, `/refresh`, `/logout`, `/me`).
  3. `clients` CRUD + cross-organization isolation (`403`/`404` on foreign `organizationId`).
  4. `invoices` CRUD, numbering uniqueness, lifecycle transitions, and `/public/invoices/:token`.

---

## 8. Bug Fix Loop
- Run tests (`npm test` / `npm run test:e2e`).
- Read the exact failure message and stack trace.
- Fix **one** bug only (no unrelated refactors).
- Re-run the failing test and full suite to confirm it passes.
- Commit immediately: **one bug per git commit**.

---

## 9. Advanced Security
- **Rate Limiting:** Apply strict `@nestjs/throttler` limits on `/auth/login`, `/auth/refresh`, `/auth/forgot-password`, `/invoices/:id/forward`, and `/public/invoices/:token`.
- **Auth / JWT Review:** Verify short-lived access token TTL (15m), refresh-token hash storage, reuse detection/revocation, and `HttpOnly` + `Secure` + `SameSite=Strict` cookie flags.
- **Dependency Audit:** Run `npm audit --omit=dev` and resolve high/critical advisories before release.
- **Structured Logging:** Log request correlation IDs, actor, and status; redact passwords, bearer tokens, refresh cookies, and SMTP secrets.

---

## 10. Ponytail Rules
- Use `/ponytail` while writing endpoints and logic (default level: `full`).
- Run `/ponytail-review` after each finished endpoint.
- Run `/ponytail-audit` before the advanced security step.
- Run `/ponytail-debt` before deploy to review deferred shortcuts.
- Ponytail must **NEVER** remove or skip: input validation, auth checks, password hashing, error handling, or tests.
- If a shortcut weakens security, choose the secure option.

---

## 11. Deploy Checklist
- [ ] All production `.env` variables set (`DATABASE_URL`, JWT secrets, `CORS_ORIGINS`, SMTP encryption key, `FIREBASE_PROJECT_ID`).
- [ ] `NODE_ENV=production` with Swagger/debug output disabled.
- [ ] HTTPS enforced at reverse proxy/load balancer (HSTS enabled).
- [ ] PostgreSQL automated backups configured and restore tested.
- [ ] `prisma migrate deploy` applied cleanly before app boot.
- [ ] Structured logs and `/api/v1/health` monitoring active and verified.
