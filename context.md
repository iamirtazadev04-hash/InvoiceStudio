# InvoiceStudio — Master Project Context

> **Purpose:** This is the primary project reference for GitHub Copilot and other AI coding agents. Read it before planning or changing the project. It consolidates the product requirements from `Invoice_Studio_Master_Product_Documentation.pdf` (53 pages) and `Invoice_Studio_Developer_Implementation_Guide.pdf` (26 pages), the approved architecture decision, and the verified state of this workspace.
>
> **Authority:** The approved architecture and explicit project decisions in this file take precedence over architecture proposals in the PDFs. The PDFs are product/technical reference material from an earlier Next.js/Supabase implementation direction; adapt their business requirements to the approved architecture below.

## 1. Product summary

**InvoiceStudio**, operating under **The Nevon** brand, is a billing and invoice-management product for internal finance teams, invoice creators, and client recipients. The main workflow is to create an accurate branded invoice, preview its printable pages, persist it, and deliver it to a client through email, WhatsApp, or (when a provider is chosen) SMS.

### Product goals

- Reduce the time to prepare a returning-client invoice to about one minute.
- Make calculations, tax/discount breakdowns, and payment instructions clear and accurate.
- Keep clients and invoices durable and isolated to the correct organization/workspace.
- Provide dependable A4 previews and PDFs, including long multi-page invoices.
- Provide traceable delivery and status history without overstating delivery guarantees.
- Offer a polished, accessible, responsive dark-luxury interface.

### User groups

- **Finance and operations:** Manage organization settings, invoices, clients, remittance defaults, team access, and audit history.
- **Invoice creators:** Select clients, prepare invoices, inspect the live A4 preview, and initiate delivery.
- **Client recipients:** Read line items, amounts, taxes, due dates, and remittance details; view/download a restricted invoice.

## 2. Approved architecture (final decision)

This is the architecture to implement:

- **Frontend:** Next.js + React.
- **Backend:** NestJS, written in TypeScript.
- **API:** REST; the frontend calls the NestJS backend over HTTP.
- **ORM:** Prisma.
- **Primary database:** PostgreSQL.
- **Authentication:** Implemented by the NestJS backend, with server-side authorization.
- **Password hashing:** Argon2id is the selected direction from the project stack.
- **Email:** Nodemailer over configured SMTP; a transactional email provider may be added by an explicit decision.

### Architecture constraints

- Do **not** put backend business APIs, authentication, authorization, or database access in Next.js API Routes.
- Do **not** use Supabase as the primary database, ORM, authentication system, or backend API layer.
- Use Prisma for application database access and PostgreSQL for persistent product data.
- Treat the PDFs' Supabase schema, RLS policies, client SDK usage, Next.js route handlers, Supabase migrations, and Vercel-specific operations as **original reference examples only**. Translate the product requirements into NestJS modules, REST endpoints, Prisma models/migrations, and PostgreSQL access controls.
- The frontend may use Next.js server/client components for presentation and frontend-specific needs, but product backend functionality remains in NestJS.
- Redis is used for distributed rate limiting when `REDIS_URL` is configured (production requires it), with an in-memory fallback outside production. Queues, object storage, deployment provider, and cloud email fallback are **not finalized** merely because some appeared in earlier scaffold requests or the PDFs. Confirm before relying on them as required infrastructure.

### Original reference architecture (not approved for this project)

Both PDFs were written for a separate Next.js 15/React 19 application using Next.js API routes and Supabase PostgreSQL/Auth/RLS. The master spec describes a functional prototype and the developer guide audits an external archive. Those claims do not establish that the same code or functionality exists in this workspace. Retain their product requirements; do not copy their backend implementation choices.

## 3. Project status and evidence

Keep the following categories distinct:

### Verified in this workspace

- `backend/` now contains a NestJS application scaffold with environment validation, URI-versioned REST routing, global DTO validation, CORS, Helmet, Swagger in non-production, Redis-backed distributed throttling (bounded in-memory fallback outside production; production fails closed with 503 on Redis errors), and a centralized exception filter.
- `backend/prisma/schema.prisma` contains the initial PostgreSQL models for users, organizations/memberships, roles/permissions, clients, invoice sequences/invoices/items, invoice activity, sessions, invitations, SMTP settings, and notifications. An initial PostgreSQL migration file has been generated but has not been applied to a database.
- Implemented backend code includes registration, login, refresh-token rotation and logout; Argon2id password hashing; Passport JWT session validation; role/permission guards; workspace listing; organization-scoped client CRUD/search; invoice draft creation/editing, calculation, status validation, numbering and activity records; and a PostgreSQL health route.
- The invoice calculator uses Prisma Decimal and half-even rounding to four decimal places. Unit tests cover the main discount/tax/shipping/deposit calculation, a half-even tie, and deposit bounds.
- Local `.env` existed before implementation and has been preserved. `.env.example`, Docker Compose, Dockerfile, and backend README now describe the intended development setup.
- The frontend invoice editor includes template selection/persistence, bank-detail inputs rendered in preview/PDF, client-side PDF/print/email handoff, backend email forwarding for saved invoices, and a secure read-only public invoice page at `/public/[token]`.
- Public invoice tokens are v2 signed UUID tokens with configurable TTL via `PUBLIC_INVOICE_TOKEN_TTL_SECONDS` (30-day default); legacy non-expiring tokens are rejected.

### Verification completed

- Prisma schema formatting, validation, and client generation succeeded with Prisma 6.19.3.
- `npm run build` succeeded.
- `npx tsc --noEmit -p tsconfig.json` succeeded.
- `npm test -- --runInBand` passed (143 tests across 19 suites).
- `npm run start` with the preserved `.env` was attempted and failed with Prisma error `P1003` because its configured PostgreSQL database does not exist. A temporary process-only connection override to the existing PostgreSQL maintenance database allowed Nest to start; `GET /api/v1/health` returned HTTP 200. The `.env` and database schema were not changed during this smoke test. The configured application database is still unavailable, so configured-database smoke tests did not run. Docker is unavailable in the current environment.
- Dependency audit baseline found 22 advisories (4 high, 18 moderate) in Prisma tooling and Jest 30 transitive chains. Targeted `overrides` in `backend/package.json` pin `deepmerge-ts@8.0.2`, `effect@3.22.5`, `glob@14.0.6`, and `minimatch@11.0.9`; `package-lock.json` was regenerated without changing direct dependency majors. Final `npm audit` reports 0 vulnerabilities; install-script allowlist warnings and the Prisma 7 config deprecation remain non-audit warnings.
- `npm run test:e2e` passed (31 tests across 5 suites) against a local migrated `invoice_studio_test` database using a process-only `E2E_DATABASE_URL`; no `.env` or test setup files were changed.
- Frontend `npx tsc --noEmit` and frontend `npm run build` passed; the build includes the dynamic route `/public/[token]`.
- Frontend template schema tests passed via `npx --no-install tsx --test lib/invoice/templateSchemas.test.ts` (2 tests); the frontend package has no dedicated test script.

### Not implemented or not database-verified

- Client-side PDF export/print, SMTP email forwarding, `wa.me` handoff, and public read-only invoice views are implemented but still require user/browser smoke verification. Automated WhatsApp Cloud API, SMS, Redis-backed jobs, invitation acceptance, member/role administration, and production deployment remain unimplemented or unverified.
- Migration application, seeding against the configured application database, and production deployment have not been verified. The health endpoint itself was smoke-tested against an existing maintenance database; database-backed product routes passed E2E tests against a separate local test database.

### Documented requirements

The requirements and acceptance themes in the following sections are product intent derived from the two PDFs and the user's approved architecture decision. They are not claims of implemented behavior.

### Planned MVP

The remaining essential billing, client, access-control, PDF, audit, and initial email/WhatsApp deep-link capabilities needed for the first useful release. Features listed as implemented above still require database-backed integration tests before being considered release-ready. Prioritize a correct, secure, tenant-isolated end-to-end flow over optional integrations.

### Future enhancements

Automated WhatsApp Cloud API delivery, SMS delivery after provider selection, vector PDF generation, additional templates, payment gateways, recurring billing, approval workflows, accounting integrations, and localization.

### Unresolved decisions

Open decisions are listed in Section 15. Do not silently turn an unresolved choice into a product fact or schema guarantee.

## 4. Product requirements

### 4.1 Invoice authoring and financial calculations

The invoice builder should support:

- Sender/company and client information, invoice number, issue date, due date, currency, notes, terms, and bank/payment instructions.
- Add, edit, duplicate, reorder, and remove dynamic line items. A line item includes description, quantity, unit rate, discount, and calculated amount.
- Quantity defaults to 1 and unit rate to 0. Negative quantities/rates are rejected with clear validation.
- Percentage and fixed-amount line discounts; a global invoice discount; configurable tax/VAT; shipping/handling; deposit/advance deductions.
- Consistent currency selection and display across line items, totals, PDF, and messages.
- Preview updates as the user edits; the source target is within 100 ms.

Specified calculation model:

1. `line gross = quantity × unit rate`
2. `line discount = line gross × discount rate / 100` for a percentage discount; otherwise the fixed discount amount.
3. `line total = line gross − line discount`
4. `subtotal = sum(line totals)`
5. `tax = taxable amount × tax/VAT rate / 100`
6. `total = subtotal + tax + shipping/handling − global discount`
7. `balance due = total − deposit paid`

MVP calculation defaults implemented in the backend (confirm against product acceptance tests before release): Prisma Decimal intermediates are rounded half-even to four decimal places; line discounts are applied before a global discount; global discounts are allocated proportionally before tax; per-line tax rates override the invoice rate; the invoice tax rate is used when a line rate is omitted; shipping is added after tax and is not taxed; discounts are capped at the applicable line/subtotal; negative amounts are rejected; and a deposit cannot exceed the calculated total. The backend accepts tax rates as fractions from `0` through `1` (for example, `0.2` means 20%). Format/display precision remains a frontend concern and the product target is two decimal places. Do not use binary floating-point for monetary arithmetic.

Currencies listed in the product requirements: USD, EUR, GBP, PKR, AED, CAD, and AUD. Multi-currency live FX conversion is deferred. Whether currency is workspace-defaulted, client-locked, or selectable per invoice must be decided.

### 4.2 Invoice lifecycle

Required statuses:

- `draft` — editable, not yet dispatched.
- `sent` — a supported delivery action has been accepted/confirmed according to the eventual channel-specific policy.
- `viewed` — a client opened the secure public invoice view.
- `paid` — payment was recorded/confirmed.
- `overdue` — still unpaid after the due date according to the chosen date/time policy.
- `cancelled` — invoice voided; retain appropriate audit history.

Expected lifecycle, adapted from the product requirements:

- `draft → sent` after a successful supported dispatch.
- `draft → cancelled` when voiding an unsent invoice is allowed.
- `sent → viewed`, `paid`, `overdue`, or `cancelled`.
- `viewed → paid`, `overdue`, or `cancelled`.
- `overdue → paid` or `cancelled`.
- `paid` and `cancelled` are terminal by default; reopening requires an explicit, audited policy.

Record relevant timestamps and actor/source for transitions. Overdue is date-derived or job-updated only after a product decision. A WhatsApp `wa.me` deep link merely opens a user-controlled composer: it does not prove that the user sent the message or that the client received it. Define whether and how that action can change invoice status; never report deep-link delivery receipts. For email and Cloud API, distinguish provider acceptance from recipient inbox delivery/read.

### 4.3 Invoice numbering

Invoice numbers should be unique within the issuing organization/workspace. A configurable pattern such as `INV-{YYYY}-{0001}` is a P1 requirement. Support safe concurrent generation (no duplicate sequence numbers); allow manual override only with a uniqueness check and clear warning. Decide on reset periods, deleted/cancelled number reuse, and transaction/sequence strategy before final schema design.

### 4.4 Client management

- Store clients durably in PostgreSQL; no in-memory-only persistence.
- Provide create/list/search/read/update/delete operations with appropriate access control.
- Suggested attributes from the source: display name (required), company, email, phone, address, tax ID, currency, notes, organization/workspace ownership, and created/updated timestamps.
- Validate email when supplied. Normalize/validate phone numbers as E.164; require an explicit country selection when the number lacks a country code rather than silently assuming a country.
- Invoice-editor search/autocomplete should be debounced (source target: 200 ms), populate appropriate client details, and allow creating/saving a client without leaving the editor.
- Enforce organization/workspace isolation in every client query and mutation. A user must not retrieve, modify, or infer another organization's records by changing an identifier.
- Decide whether deletion is hard delete, soft delete, or archival, and how historical invoices preserve client details.

### 4.5 Live preview, pagination, and PDF

- The design reference is a true-to-scale A4 page: 210 × 297 mm, approximately 794 × 1123 px at 96 DPI.
- Support 50%, 75%, 100%, and fit-to-window preview controls.
- Multi-page invoices must not split a line item horizontally across a page break.
- Repeat table headings on page 2 and later pages. Avoid orphaned headers/rows.
- Keep totals and bank/remittance information together on the final page; add an overflow page when needed. Display `Page X of Y`.
- Exported PDFs should closely match the preview, preserve special characters, avoid clipping, and use a sanitized filename such as `Invoice_[invoiceNumber]_[clientName].pdf`.
- Source reference implementation: client-side `html2canvas` captures the invoice DOM at 3× scale and `jsPDF` embeds the resulting PNG. This produces raster text (not selectable/searchable) and relatively large files (about 1.2 MB in the audited prototype). This is a description of the reference product, not verified workspace code.
- MVP reference calls for retaining/improving the 3× canvas route; the master spec also targets crisp, print-quality output (300-DPI equivalent). Validate actual print fidelity and performance.
- Future enhancement: searchable/vector PDF via `@react-pdf/renderer` or server-side Chromium/Puppeteer. The reference guide estimates substantially smaller vector PDFs; treat that as a target, not a guarantee.
- Decide where PDF buffers are rendered/stored and how long exports/public downloads remain available.

## 5. Client delivery requirements

### 5.1 Email

- Authenticated user initiates email delivery from the invoice editor/list through the unified forwarding experience.
- Send a responsive, broadly compatible, branded HTML email with invoice number, amount/currency, due date, client greeting, personalized message, and secure invoice view link where available.
- Support recipient, recipient name, subject, optional CC/BCC, custom message, and a PDF attachment checkbox (default enabled).
- Attach a valid PDF as `application/pdf`, with a sanitized name such as `Invoice_[invoiceNumber]_[sanitizedClient].pdf`.
- Use Nodemailer with workspace/organization SMTP configuration. Source examples include host, port, encryption mode, auth user, sender name/email, and verification state. Port 465 normally uses implicit TLS; 587 commonly uses STARTTLS, but validate configuration rather than infer security from a user-controlled string.
- Store SMTP credentials encrypted at rest using AES-256-GCM with unique IV and authentication tag. Keep encryption keys out of source control and logs; define key rotation/versioning and safe migration before deployment.
- The source guide proposes retry delays of 1, 3, and 8 seconds for SMTP failures, diagnostics on permanent failure, and optional Resend API fallback. Clarify whether “3 attempts” includes the initial attempt and decide if a provider fallback is approved. Use bounded retries and idempotency so a retry does not accidentally send duplicate invoices.
- Only transition to `sent` after the selected dispatch-acceptance condition. Persist the provider message ID/status and activity record. SMTP acceptance is not proof of inbox delivery.
- Provide a test-email path for authorized administrators and useful configuration/connection diagnostics without returning secrets.

### 5.2 WhatsApp deep link — MVP

- No Meta account is required for the user-mediated `wa.me` flow.
- Normalize/validate the international recipient number using E.164; strip formatting characters and use an explicit country selector for local-format input. The PDF sample defaults to `+1`, but the product must not silently apply that default to all users.
- Generate an encoded message containing client/company, invoice number, amount/currency, due date, secure public invoice link, and optionally bank/remittance details.
- Open `https://wa.me/{digits}?text={encodedMessage}` in a new tab/app with safe browser window options.
- The client/user must press Send in WhatsApp. This route provides no reliable send/delivered/read receipt; record only the fact that a link/share flow was initiated if appropriate.

### 5.3 Meta WhatsApp Business Cloud API — future / Phase 1.5

- Optional automated enterprise delivery using an approved business template and a PDF document attachment.
- Requires organization configuration and protected Meta credentials/phone-number identity.
- The reference guide names Graph API v20.0; verify the supported API version and template rules at implementation time.
- Handle upload, message submission, provider message IDs, webhook authenticity, and `sent`/`delivered`/`read` status updates.
- Persist status events and correlate them to the correct invoice/organization. Do not expose credentials or accept unauthenticated status updates.
- This is separate from the user-mediated `wa.me` deep-link and is not an MVP prerequisite unless explicitly reprioritized.

### 5.4 SMS — planned, provider undecided

The product includes a Phone/SMS tab with recipient number, short message/link preview, and send action. SMS delivery is planned, but no provider, credential model, cost plan, compliance/consent process, or delivery semantics are approved. Do not select or claim a provider (the developer PDF mentions Twilio/Infobip only as examples) without user approval. Until configured, distinguish preview/deep-link behavior from actual SMS transmission.

### 5.5 Public invoice access

- Provide a secure, read-only view and PDF download for a specific invoice using an unguessable cryptographic token/slug.
- A public token grants access only to the intended invoice and fields; it must not expose administrative data, client lists, other organizations, or mutation operations.
- Paid/cancelled state should be reflected on the public invoice view.
- Token lifetime, revocation/rotation, storage hashing, indexing, and whether access is disabled after cancellation are unresolved; choose deliberately and test.

## 6. Users, roles, and permissions

All authorization must be enforced by NestJS guards/services against the authenticated user’s organization membership and requested action. UI visibility is not an authorization boundary.

| Role | Intended responsibilities and permissions |
|---|---|
| `owner` | Owns the organization/workspace; full access to organization settings, member/invitation management, roles, SMTP settings, clients, invoices, reports, audit history, and ownership-level controls. Ownership transfer/deletion policy is unresolved. |
| `admin` | Operational administration: manage members within allowed policy, organization settings, SMTP/email configuration, clients, invoices, and reports/audit views. Whether admins may transfer ownership or delete the organization is unresolved; default to owner-only for those high-impact actions. |
| `member` | Create/edit invoices and clients, preview/download PDFs, and initiate approved delivery channels. No access to organization-wide security settings, SMTP credential management, member/role administration, or owner-only operations unless separately granted. |
| `guest` | Read-only access to explicitly permitted invoices/client information. No create/edit/delete, configuration, or delivery actions by default. Scope of guest visibility (all organization invoices versus explicitly shared records) is unresolved. |

`guest` is the canonical role name in the approved list. The source PDF also uses `viewer`; treat `viewer` as a reference synonym, not a second role, unless a product decision adds it.

Fine-grained `Permission` records/constants may support these role capabilities. Final permission names, role assignment rules, custom roles, invitation role limits, and guest data scope require an explicit authorization matrix before implementation.

## 7. Data architecture: NestJS + Prisma + PostgreSQL

Use Prisma as the backend's database access and schema/migration tool. Design organization-scoped relations so tenant ownership is explicit and consistently checked in service queries. Never trust a client-supplied `organizationId` without verifying membership and permission. PostgreSQL foreign keys, unique constraints, indexes, transactions, and appropriate database roles should reinforce—not replace—NestJS authorization.

The entities below describe responsibilities and relationship intent, **not a finalized Prisma schema**:

| Entity | Responsibility and expected relationships |
|---|---|
| `User` | Identity/profile and authentication subject. Relates to organization memberships and sessions/refresh tokens. Email normalization and whether email is globally unique are decisions to settle. |
| `Organization` / `Workspace` | Tenant boundary and owner of business data/settings. Prefer one consistent domain name (`Organization` or `Workspace`) across API, models, and UI. |
| `OrganizationMember` | Join between User and Organization; stores membership status and assigned role. Enforce one active membership per user/organization unless a clear alternative is approved. |
| `Role` / `Permission` | Defines organization capabilities and role-to-permission assignments. Decide whether built-in roles are fixed enums, persisted records, or support custom roles; do not create an unreviewed privilege model. |
| `Client` | Organization-scoped billing contact and profile. Relates to invoices; historical invoice snapshots may be needed when client details change. |
| `Invoice` | Organization-owned invoice, client relationship, number, dates, currency, totals, status, public-view token metadata, delivery timestamps, and creator/updater references as required. |
| `InvoiceItem` | Ordered invoice line: description, quantity, unit price, discount kind/value, tax treatment, and calculated/snapshotted amounts. Store decimal values at explicitly chosen precision/scale. |
| `InvoiceActivityLog` | Append-oriented, organization-scoped record of actor, invoice, event/action, timestamp, and safe structured details. Do not place secrets or unnecessary personal data in details. |
| `Session` / `RefreshToken` | Server-managed login/session and refresh-token lifecycle, expiry, rotation, revocation, and device metadata. Persist only a secure hash of bearer refresh tokens if they are stored. |
| `EmailSettings` / `SmtpSettings` | Organization email sender/SMTP configuration and verification metadata. Protect encrypted credential fields and keep secrets out of ordinary reads/logs. Decide whether to retain multiple provider configurations/history. |
| `Invitation` | Organization invitation addressed to a normalized email, scoped role, token hash, inviter, expiry, acceptance/revocation state. One-time use and duplicate/pending invitation behavior must be defined. |
| `Notification` | In-app or delivery-related notification, recipient, organization, channel/type, status, and safe payload/reference. Avoid duplicating provider activity logs without a clear distinction. |

### Relationship and constraint principles

- Organization owns clients, invoices, SMTP settings, invitations, logs, and applicable notifications. Membership links users to organizations.
- Every tenant-owned read/write must constrain by the authenticated organization membership in the same operation/transaction as applicable.
- Every invoice item must belong to one invoice; verify the invoice belongs to the active organization before accessing items.
- Invoice number uniqueness should be organization-scoped. Public invoice tokens should be unique and unguessable.
- Use PostgreSQL decimal/numeric representations for money and quantities; define precision/scale, rounding, and supported currency codes before migrations.
- Add indexes for common organization-scoped list/search/status/date queries and token lookup, based on measured query needs.
- Define foreign-key delete behavior deliberately. Audit retention and invoice history may require soft-delete/archive or snapshots rather than cascaded deletion.
- Prefer transactions for invoice + items + numbering and for status + activity log changes where consistency requires it.
- SMTP encrypted secret storage needs a documented encryption envelope/version and key-rotation plan.

### Unresolved schema decisions

No final database schema has been approved. In particular, settle: `Organization` vs `Workspace` naming; user/email uniqueness and multi-organization membership; membership/role storage and custom roles; invoice/client snapshot policy; decimal precision and rounding; numbering sequence/period reset; delete/retention policy; public-token expiry/storage; notification versus activity-log boundaries; email-setting cardinality; and SMS/provider status tables.

## 8. Backend module architecture

Business rules belong in services/use cases. Controllers handle HTTP and delegate to services. DTOs define and validate inputs/outputs. Guards/decorators establish authenticated identity, organization context, and permission checks. Prisma access should be composed through the Prisma module/service or existing repository conventions; avoid spreading unscoped queries across controllers.

| NestJS module | Responsibilities and typical surfaces |
|---|---|
| `AuthModule` | Login/registration policy, credential verification, Argon2id password hashing, access/refresh issuance, refresh rotation/revocation, authentication strategies/guards, auth DTOs/controllers, and safe identity decorators. No complete auth implementation has been verified. |
| `UsersModule` | User profile/read/update and administrative user operations, DTO validation, and user services; enforce organization authorization for member data. |
| `SessionsModule` | Session/refresh-token persistence, rotation, device/session listing, logout/revocation, expiry cleanup policy, and session guards/services. |
| `OrganizationsModule` | Organization profile/settings and member lifecycle; membership checks and active organization context; invitation coordination. |
| `InvitationsModule` | Create, list, revoke, and accept organization invitations; validate role scope and expiry, protect one-time invitation tokens, and update membership through organization services. |
| `RolesModule` | Built-in/custom role lifecycle and role assignment validation, subject to approved RBAC policy. |
| `PermissionsModule` | Permission definitions, role-to-permission evaluation, policy helpers/guards/decorators; consistent server-side enforcement. |
| `ClientsModule` | Organization-scoped client CRUD/search/autocomplete, email/phone validation, client services and DTOs, historical invoice compatibility. |
| `InvoicesModule` | Invoice CRUD/list filtering, numbering, line-item validation, calculation/business rules, state transitions, PDF orchestration, and organization-scoped access. Keep calculation logic in services/domain helpers, not controllers. |
| `EmailModule` | Per-organization sender/SMTP settings, AES-256-GCM credential protection, verification/test email, Nodemailer transport, safe HTML templates, PDF attachment dispatch, bounded retries, delivery outcome mapping. |
| `NotificationsModule` | In-app and cross-channel notification coordination/status; integrates with email/WhatsApp/SMS providers without owning invoice calculation or authorization policy. Provider selection for SMS is unresolved. |
| `AuditLogsModule` | Append/query authorized audit activity; capture actor, organization, target, action, time, and safe context. Keep audit records protected from normal mutation. |
| `FilesModule` | PDF generation/download and any approved file storage/streaming, filename safety, access checks, size/type controls, and retention. Storage provider is not finalized. |
| `HealthModule` | Liveness/readiness and sanitized checks for the API and required dependencies. Do not expose secrets or claim a dependency is healthy without checking it. |
| `DatabaseModule` | Database configuration/lifecycle/migrations and shared database infrastructure conventions. The exact division from `PrismaModule` must stay simple and explicit. |
| `PrismaModule` | Provide the Prisma client/service, connection lifecycle, and typed access to PostgreSQL for feature modules. Do not bypass Prisma with a second primary ORM. |

Feature modules may use controllers, services, DTOs, guards, decorators, and Prisma-facing data-access helpers as appropriate. Do not create empty abstractions/repositories solely for ceremony; follow established project conventions once implemented.

## 9. REST API responsibilities (adapted proposal)

These are **proposed NestJS REST routes**, adapted from Next.js route contracts in the PDFs. They are not verified or implemented. Use a consistent API prefix/version (suggested `/api/v1`); confirm the exact prefix and pagination/error conventions before freezing external contracts. Require authentication and active organization membership by default, except explicitly public health/public invoice access.

| Area | Proposed routes | Access |
|---|---|---|
| Authentication | `POST /api/v1/auth/login`, `/refresh`, `/logout`; `GET /api/v1/auth/me`. Registration and password recovery routes are conditional on the approved account policy. | Public for login/registration/recovery; refresh uses the approved refresh-token transport; logout/me require a valid session as appropriate. |
| Users | `GET /api/v1/users/me`, `PATCH /api/v1/users/me`; administrative `GET /api/v1/organizations/:organizationId/members`, member-role/update/remove actions. | Authenticated; administrative operations require the appropriate organization permission. |
| Organizations | `POST /api/v1/organizations`, `GET /api/v1/organizations`, `GET/PATCH /api/v1/organizations/:organizationId`; `GET/POST /api/v1/organizations/:organizationId/invitations`, accept/revoke invitation actions. | Authenticated; verify membership/role on every organization-scoped route. |
| Roles and permissions | `GET /api/v1/organizations/:organizationId/roles`, `GET /api/v1/permissions` (or equivalent capability endpoint). Mutations only if custom roles are approved. | Authenticated; role administration is owner/admin gated. |
| Clients | `GET/POST /api/v1/clients`, `GET/PATCH/DELETE /api/v1/clients/:clientId`; search via validated query parameters. | Authenticated; organization-scoped. |
| Invoices | `GET/POST /api/v1/invoices`, `GET/PATCH/DELETE /api/v1/invoices/:invoiceId`; list supports pagination/filter/search; `GET /api/v1/invoices/:invoiceId/pdf` for authorized PDF download. | Authenticated; organization-scoped and role-checked. |
| Invoice forwarding | `POST /api/v1/invoices/:invoiceId/forward` with a validated channel payload. Email-specific behavior may alternatively use `POST /api/v1/invoices/:invoiceId/send-email`; do not expose two competing contracts without a decision. | Authenticated; member/owner/admin capabilities as allowed. Provider results and status changes must be explicit. |
| Email configuration | `GET/PATCH /api/v1/organizations/:organizationId/email-settings`; `POST /api/v1/organizations/:organizationId/email-settings/test`. | Owner/admin or explicitly authorized role; never return decrypted secrets. |
| Public invoice viewing | `GET /api/v1/public/invoices/:token`; `GET /api/v1/public/invoices/:token/pdf`. | Public token only; read-only, narrow response, rate-limited, no tenant enumeration. |
| Notifications | `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:notificationId/read` and channel/provider callback endpoints as approved. | User/organization-scoped; external callbacks require provider authentication/signature and replay protection. |
| Health | `GET /api/v1/health` or split liveness/readiness endpoints. | Public/sanitized operational response; no credential or internal topology leakage. |

Use DTOs for request validation and stable response contracts. Never accept arbitrary tenant IDs, role names, invoice statuses, totals, or delivery outcomes without server-side authorization and domain validation. Final HTTP status codes, endpoint names, versioning, webhook routes, and response envelopes remain subject to API design review.

## 10. Frontend and experience requirements

The Next.js + React frontend is a separate presentation client of the NestJS REST API. It should not access PostgreSQL/Prisma directly or reimplement trusted backend calculations/authorization.

### Main surfaces

- Dashboard with receivables, paid, pending, overdue metrics, and recent invoices.
- Invoice list with search, date/status filters, pagination, row actions, and optional bulk actions.
- Invoice editor with sender/client/metadata/items/remittance inputs and a live A4 preview.
- Client directory with search, cards/table, add/edit details, and invoice shortcut.
- Admin/settings screens for company defaults, user/organization management, and SMTP configuration as authorized.
- Unified forwarding dialog with Email, WhatsApp, and Phone/SMS tabs; idle/loading/success/error states and clear delivery semantics.
- Public read-only invoice page with PDF download and visible paid/cancelled state.

### Visual/accessibility direction

Dark luxury glassmorphism with restrained ambient gradients, translucent surfaces, soft borders, and responsive layouts.

- Base `#0B0F19`; secondary `#111827`.
- Indigo `#6366F1` / highlight `#818CF8`; cyan `#06B6D4` / `#38BDF8`.
- Success `#10B981`; warning `#F59E0B`; danger `#EF4444`.
- Primary text `#F8FAFC`; secondary `#94A3B8`; muted `#64748B`.
- Reference glass: subtle blur around 12 px; cards around 16 px; elevated modals around 24 px, with translucent fills, borders, and restrained shadows.
- Provide readable opaque fallbacks when `backdrop-filter` is unavailable.
- Meet WCAG AA contrast: at least 4.5:1 for normal body text and 3:1 for large text. Test contrast against actual composited backgrounds.
- Keep transitions near 200–250 ms, support reduced-motion preferences, keyboard access, focus visibility, semantic controls, and mobile layouts.

## 11. Security requirements

- **Authentication:** NestJS-owned authentication; verify credentials and token/session claims server-side. Define access-token expiry, refresh-token rotation/reuse detection, revocation, logout semantics, signing algorithm/key management, and recovery flows before release.
- **Password storage:** Argon2id with reviewed parameters and per-password salts through a maintained implementation. Never store or log plaintext passwords.
- **Access/refresh tokens:** Keep access tokens short-lived. Persist only hashes of refresh tokens where stored; rotate on use and revoke on logout, compromise, or account/security changes. Exact TTL and cookie/header policy is unresolved.
- **Secure cookies:** If browser refresh/session credentials use cookies, use `HttpOnly`, `Secure`, and an appropriate `SameSite` policy; implement CSRF defenses when needed. Do not put long-lived bearer tokens in local storage by default. Decide how Next.js frontend and API origins/CORS affect cookie use.
- **Authorization/RBAC:** Enforce role/permission checks in NestJS guards/services and verify active membership for every organization-scoped operation. Never rely on frontend hiding.
- **Tenant isolation:** Every database read/write must scope to the authenticated organization, including nested invoice items, client lookups, files, settings, invitations, notifications, and audit logs. Avoid insecure direct-object references.
- **PostgreSQL/Prisma:** Use bound/parameterized Prisma queries, least-privilege database credentials, constraints/transactions, safe migrations, TLS in production, backups, and tested restore procedures. Do not construct unsafe raw SQL.
- **Input/output safety:** DTO validation, strict whitelisting, payload/attachment limits, email/URL validation, safe filenames, escaping/sanitization in HTML email and generated PDFs, and consistent error responses.
- **Rate limiting:** Protect login, refresh, invitation, email/send, public invoice, and webhook-sensitive paths. Store/coordinate rate-limit state only after the backing design is approved.
- **SMTP credential encryption:** AES-256-GCM with unique IV and authentication tag; protect keys via deployment secrets/KMS, version encrypted values, plan rotation, never expose decrypted values, and never log secrets.
- **Public invoice access:** High-entropy unguessable tokens, narrow read-only DTOs, expiry/revocation policy, rate limiting, no predictable IDs as authorization, and no cross-tenant exposure.
- **Webhooks:** Verify provider signatures, timestamp/replay rules, and idempotency before persisting status updates.
- **Observability:** Structured logs and correlation IDs; omit passwords, raw tokens, SMTP credentials, and unnecessary invoice/client PII. Audit logs are distinct from diagnostic logs.
- **CORS/headers:** Allow only approved frontend origins in production; apply appropriate security headers and HTTPS/HSTS at the actual deployment edge.

## 12. Audit, activity, and delivery status

Record organization-scoped, timestamped activity for:

- Invoice creation, updates, and deletion/archival.
- PDF downloads/exports.
- Email dispatch attempts and provider acceptance/failure.
- WhatsApp forwarding/link initiation; Cloud API provider lifecycle events when enabled.
- Invoice status changes, including actor/source and prior/new state when appropriate.
- Relevant client, membership, invitation, and configuration changes as the audit policy is finalized.

Audit records should identify the actor (or public/system event), organization, target entity, action, time, and safe structured context. Keep them append-oriented and access-controlled. Define retention, privacy/export requirements, and deletion/legal retention behavior before claiming immutability or compliance. Separate “user initiated/opened a deep link” from “provider sent/delivered/read”.

## 13. Testing and acceptance criteria

Add targeted unit, integration, and end-to-end tests as features are implemented. At minimum verify:

- Decimal financial calculations: integer/fractional quantities, percentage/fixed discounts, taxes, shipping, deposits, currencies, boundaries, and exact rounding rules.
- Invoice numbering uniqueness under concurrent creation and manual duplicate handling.
- Client CRUD/search/autofill, validation, durable persistence, and strict cross-organization isolation.
- RBAC at the API/service boundary for every role and direct unauthorized record-ID access.
- Invoice lifecycle transitions, due-date/overdue policy, public view events, and terminal-state restrictions.
- PDF single/multi-page output: repeated headings, unbroken rows, last-page totals/remittance, special characters, filename safety, preview fidelity, and performance.
- Email templates, PDF attachment validity, successful provider acceptance/status/audit, missing/misconfigured SMTP, transient retries, permanent failures, idempotency, and secret redaction.
- WhatsApp E.164 validation and encoded deep links; tests must not imply a message was delivered.
- Meta webhook signature/replay validation and status correlation if/when Cloud API is implemented.
- Public token access boundaries, expiry/revocation, rate limits, and read-only behavior.
- Responsive/accessibility behavior, contrast, keyboard/focus/reduced motion, and blur fallback.
- Health checks report dependency failures accurately without revealing secrets.

Reference performance targets from the product documents: preview response within 100 ms, single-page PDF within 3 seconds, multi-page PDF within 5 seconds, email dispatch within 5 seconds, and >99.2% delivery success. Treat these as measurable targets, not verified guarantees; define test environments and measurement boundaries.

## 14. Delivery roadmap

Sequence below adapts the source documents to the approved NestJS architecture. Product requirements are prioritized; roadmap order may be adjusted with explicit approval.

1. **Foundation and project configuration (MVP; code present):** Bootstrap, environment validation, REST versioning, CORS/security headers, API docs, Docker/dev workflow, and basic test commands exist. Startup still requires a provisioned PostgreSQL database.
2. **PostgreSQL and Prisma (MVP; schema/migration present, database pending):** Prisma models, initial migration, client generation, connection lifecycle, decimal strategy, and role seed code exist. The migration and seed have not been run against a database. Decide Redis use separately.
3. **Authentication and sessions (MVP; implementation present, database-backed release verification pending):** Argon2id registration/login, email verification, password recovery, short-lived JWT access tokens, hashed/rotated refresh tokens in HttpOnly SameSite=Strict cookies, session revocation, DTOs, guards, and route throttling are implemented. Signup creates a workspace and assigns its creator `OWNER`.
4. **Organizations and RBAC (MVP; partial):** A default owner/admin/member/guest permission map, authorization guards, and workspace listing exist. Member management, invitation acceptance, custom roles, and tenant-boundary integration tests remain.
5. **Client management (MVP; implementation pending database verification):** Organization-scoped CRUD, soft deletion, search, and DTO validation exist. Frontend autocomplete/quick-save and database-backed integration tests remain.
6. **Invoice management and calculations (MVP; partial):** Draft create/edit/delete, list/read, Decimal calculations, lifecycle validation, annual per-organization invoice numbering, and invoice activity writes exist. Delivery/view/overdue automation and database-backed integration tests remain.
7. **PDF generation and pagination (MVP):** A4 preview integration, raster baseline decision, multi-page pagination, stable attachment/download flow, public read-only view, and fidelity tests. Vector PDF is a later enhancement unless reprioritized.
8. **Email delivery (MVP):** SMTP settings and test, AES-GCM credential protection, Nodemailer templates/attachments, bounded retries, error handling, delivery/audit status, and idempotency.
9. **WhatsApp integration (MVP deep link; API future):** E.164 validation and user-mediated `wa.me` flow with secure invoice link. Meta Cloud API, document upload, templates, and webhooks are Phase 1.5.
10. **SMS integration (planned):** Decide provider, consent/compliance, secrets, cost, status, retries, and failure semantics before implementation; provider remains unselected.
11. **Audit logs and notifications (MVP core audit; notification channels phased):** Cover required invoice/business events, safe actor/activity queries, and any approved in-app notification/queue behavior.
12. **Testing, security, and production deployment (MVP release gate):** Unit/integration/E2E suites, security review, tenant isolation, operational logging/health, secrets management, migrations, backup/restore, monitoring, and documented deployment/runbooks. Confirm deployment target for NestJS + Next.js.

### Future enhancements (not MVP commitments)

- Meta WhatsApp Business Cloud API automated sending and message-status webhooks.
- Searchable/vector PDF via React PDF or server-rendered Chromium.
- Extra invoice templates beyond the audited single `nevon-executive` reference template.
- Online payment checkout (Stripe/PayPal/Razorpay), recurring billing, multi-party approvals, accounting-system synchronization, live FX, and multi-language/RTL.
- AI invoice review: the source audit says the old prototype endpoint was disabled due to provider quota issues; keep out of MVP absent a new approved use case and cost/security plan.

## 15. Unresolved product and architecture decisions

Resolve these with the product owner before they become schema/API contracts:

1. Organization versus workspace naming and whether users can belong to multiple organizations.
2. Final permission matrix, guest visibility, custom roles, role assignment limits, ownership transfer, and organization deletion.
3. MVP defaults currently implemented: open self-registration creates an owner workspace; access tokens last 15 minutes; refresh sessions last 7 days and rotate in a secure-in-production HttpOnly SameSite=Strict cookie. Email verification and password recovery are implemented. Confirm these policies, membership invitation, deployment origins, and production rollout settings before release.
4. MVP calculation defaults are recorded in Section 4.1. Confirm currency locking/defaulting, supported-currency allow-list, display precision, and tax/discount behavior with product acceptance tests.
5. The current invoice number pattern is `INV-YYYY-000001` with a yearly sequence per organization; deleted numbers are not reused. Confirm whether manual overrides or a different reset policy are required.
6. Invoice/client snapshot policy and soft-delete/retention behavior for clients, invoices, and immutable/audit history.
7. Manual status routes currently reject `sent`, `viewed`, and `overdue`; delivery, public-view and scheduler integrations must set those states. Confirm channel-specific dispatch acceptance, overdue timezone/scheduling, and payment confirmation source before implementing those integrations.
8. Public-link token expiry is implemented as a signed 30-day default via `PUBLIC_INVOICE_TOKEN_TTL_SECONDS`; revocation/rotation, storage strategy, privacy, cancelled-invoice access, and invalidation of legacy links still need confirmation.
9. SMTP retry interpretation (number of total attempts versus retries), provider fallback approval, retry queue/idempotency mechanism, and delivery-status vocabulary.
10. SMS provider, consent/compliance, pricing, delivery callbacks, and rollout.
11. Redis is selected for distributed rate limiting; queues/caching/other Redis uses, file/PDF storage provider, deployment/hosting topology, backup/retention targets, and operational SLOs remain unresolved.
12. `PrismaModule` currently provides the shared Prisma client; the older `DatabaseModule` scaffold remains unused. The current REST prefix/version is `/api/v1`; pagination/error contracts and webhook routes still need product/API decisions.

## 16. Permanent GitHub Copilot instructions

For every project task:

1. Always read this `context.md` before starting a new task.
2. Follow NestJS + TypeScript + Prisma + PostgreSQL for backend architecture; Next.js + React is the frontend and communicates with the backend through REST.
3. Never implement backend APIs inside Next.js.
4. Never introduce Supabase as the primary backend, database, ORM, or authentication system. References to it describe only the original PDFs' implementation direction.
5. Inspect existing files and project state before creating or modifying anything; preserve user changes.
6. Follow the established NestJS module/folder conventions and existing code patterns.
7. Use validated DTOs and appropriate authentication, role, permission, and organization-scope guards.
8. Keep business logic in services/domain functions; keep controllers focused on HTTP request/response concerns.
9. Use Prisma for PostgreSQL data access and migrations; do not introduce a second primary ORM.
10. Enforce organization/workspace isolation in every relevant query and mutation, including nested entities and files.
11. Never expose secrets, decrypted SMTP credentials, raw tokens, or sensitive provider payloads.
12. Avoid duplicate code, unnecessary abstractions, unapproved providers, and unnecessary dependencies.
13. Write tests for important business logic, security boundaries, and regression-prone calculations.
14. Run the smallest relevant tests/type checks/build after changes and report results accurately.
15. Update documentation when architecture, contracts, implementation status, or operational behavior changes.
16. Never claim a feature is implemented or verified without inspecting/running the relevant code.
17. Ask for clarification when requirements or high-impact decisions are ambiguous; clearly label proposals, plans, and unresolved items.
