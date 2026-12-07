import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { PrismaService } from '../src/database/prisma.service';
import { createTestApp } from './test-app';

describe('Backend E2E Suite (test DB)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  const createdEmails: string[] = [];
  const orgAEmail = `e2e-org-a-${Date.now()}@example.com`;
  const orgBEmail = `e2e-org-b-${Date.now()}@example.com`;
  const password = 'StrongPassword!123';

  let tokenA = '';
  let tokenB = '';
  let refreshCookieA = '';

  let clientBId = '';
  let invoiceBId = '';
  let invoiceAId = '';

  async function getCsrfHeaders() {
    const csrf = await request(app.getHttpServer())
      .get('/api/v1/auth/csrf-token')
      .set('Origin', 'http://localhost:3000');
    expect(csrf.status).toBe(200);
    const setCookieHeader = csrf.headers['set-cookie'];
    const cookies = Array.isArray(setCookieHeader)
      ? setCookieHeader
      : setCookieHeader
        ? [setCookieHeader]
        : [];
    const cookie = cookies.find((value) => value.startsWith('invoice_studio_csrf='));
    if (!cookie) throw new Error('CSRF cookie was not issued');
    return {
      origin: 'http://localhost:3000',
      cookie: cookie.split(';')[0]!,
      token: csrf.body.csrfToken as string,
    };
  }

  async function registerAndLogin(email: string, orgName: string) {
    createdEmails.push(email);
    const regRes = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        fullName: 'E2E User',
        email,
        password,
        organizationName: orgName,
      });
    expect([200, 201]).toContain(regRes.status);

    await prisma.user.updateMany({
      where: { email },
      data: { emailVerifiedAt: new Date() },
    });

    const loginRes = await request(app.getHttpServer())
      .post('/api/v1/auth/login')
      .send({ email, password });
    expect([200, 201]).toContain(loginRes.status);

    const setCookieHeader = loginRes.headers['set-cookie'];
    const cookies = Array.isArray(setCookieHeader)
      ? setCookieHeader
      : setCookieHeader
        ? [setCookieHeader]
        : [];
    const refreshCookie = cookies.find((c: string) =>
      c.includes('invoice_studio_refresh='),
    );

    return {
      accessToken: loginRes.body.accessToken as string,
      refreshCookie: refreshCookie ?? '',
    };
  }

  beforeAll(async () => {
    app = await createTestApp();
    prisma = app.get(PrismaService);
  }, 30000);

  afterAll(async () => {
    if (prisma && createdEmails.length > 0) {
      const users = await prisma.user.findMany({
        where: { email: { in: createdEmails } },
        select: { id: true },
      });
      const userIds = users.map((u) => u.id);
      const organizationOwners = new Map<string, string>();

      for (const userId of userIds) {
        const memberships = await prisma.withUser(userId, (transaction) =>
          transaction.organizationMember.findMany({
            where: { userId },
            select: { organizationId: true },
          }),
        );
        for (const membership of memberships) {
          organizationOwners.set(membership.organizationId, userId);
        }
      }

      for (const [organizationId, userId] of organizationOwners) {
        await prisma.withOrganization(organizationId, userId, async (transaction) => {
          await transaction.invitation.deleteMany({ where: { organizationId } });
          await transaction.notification.deleteMany({ where: { organizationId } });
          await transaction.invoiceActivityLog.deleteMany({ where: { organizationId } });
          await transaction.invoiceItem.deleteMany({
            where: { invoice: { organizationId } },
          });
          await transaction.invoice.deleteMany({ where: { organizationId } });
          await transaction.invoiceSequence.deleteMany({ where: { organizationId } });
          await transaction.client.deleteMany({ where: { organizationId } });
          await transaction.workspaceSettings.deleteMany({ where: { organizationId } });
          await transaction.session.deleteMany({ where: { organizationId } });
          await transaction.organizationMember.deleteMany({ where: { organizationId } });
          await transaction.organization.deleteMany({ where: { id: organizationId } });
        });
      }
      if (userIds.length > 0) {
        await prisma.user.deleteMany({
          where: { id: { in: userIds } },
        });
      }
    }
    if (app) {
      await app.close();
    }
  }, 30000);

  describe('2. Auth: register, login, refresh, logout, /me', () => {
    it('registers and logs in user A', async () => {
      const authA = await registerAndLogin(orgAEmail, 'Org Alpha');
      tokenA = authA.accessToken;
      refreshCookieA = authA.refreshCookie;
      expect(tokenA).toBeTruthy();
      expect(refreshCookieA).toContain('invoice_studio_refresh=');
    });

    it('rejects wrong password with 401', async () => {
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email: orgAEmail, password: 'WrongPassword!123' });
      expect(res.status).toBe(401);
    });

    it('rejects /me with missing token (401)', async () => {
      const res = await request(app.getHttpServer()).get('/api/v1/auth/me');
      expect(res.status).toBe(401);
    });

    it('returns authenticated user on GET /api/v1/auth/me', async () => {
      const res = await request(app.getHttpServer())
        .get('/api/v1/auth/me')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(res.status).toBe(200);
      expect(res.body.userId).toBeTruthy();
      expect(res.body.organizationId).toBeTruthy();
      expect(res.body.roleCode).toBe('OWNER');
      expect(res.body.passwordHash).toBeUndefined();
    });

    it('rotates refresh token via POST /api/v1/auth/refresh', async () => {
      const csrf = await getCsrfHeaders();
      const res = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Origin', csrf.origin)
        .set('Cookie', [refreshCookieA, csrf.cookie])
        .set('X-CSRF-Token', csrf.token);
      expect([200, 201]).toContain(res.status);
      expect(res.body.accessToken).toBeTruthy();
      tokenA = res.body.accessToken;
    });

    it('logs out via POST /api/v1/auth/logout and revokes session', async () => {
      const authTemp = await registerAndLogin(
        `e2e-logout-${Date.now()}@example.com`,
        'Org Logout',
      );
      const logoutRes = await request(app.getHttpServer())
        .post('/api/v1/auth/logout')
        .set('Origin', 'http://localhost:3000')
        .set('Authorization', `Bearer ${authTemp.accessToken}`);
      expect([200, 201, 204]).toContain(logoutRes.status);

      const csrf = await getCsrfHeaders();
      const refreshAfter = await request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .set('Origin', csrf.origin)
        .set('Cookie', [authTemp.refreshCookie, csrf.cookie])
        .set('X-CSRF-Token', csrf.token);
      expect(refreshAfter.status).toBe(401);
    });
  });

  describe('3. Organization isolation', () => {
    it('creates Org B client and invoice, then blocks Org A from reading/updating/deleting them', async () => {
      const authB = await registerAndLogin(orgBEmail, 'Org Beta');
      tokenB = authB.accessToken;

      const clientRes = await request(app.getHttpServer())
        .post('/api/v1/clients')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ name: 'Beta Client', email: 'beta-client@example.com' });
      expect(clientRes.status).toBe(201);
      clientBId = clientRes.body.id;

      const invRes = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({
          clientId: clientBId,
          invoiceNumber: 'INV-2026-0001',
          issueDate: '2026-11-26',
          dueDate: '2026-12-26',
          items: [{ description: 'Design', quantity: 1, unitPrice: 100 }],
        });
      expect(invRes.status).toBe(201);
      invoiceBId = invRes.body.id;

      const getClientA = await request(app.getHttpServer())
        .get(`/api/v1/clients/${clientBId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect([403, 404]).toContain(getClientA.status);

      const patchClientA = await request(app.getHttpServer())
        .patch(`/api/v1/clients/${clientBId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Hacked' });
      expect([403, 404]).toContain(patchClientA.status);

      const delClientA = await request(app.getHttpServer())
        .delete(`/api/v1/clients/${clientBId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect([403, 404]).toContain(delClientA.status);

      const getInvA = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${invoiceBId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect([403, 404]).toContain(getInvA.status);

      const patchInvA = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${invoiceBId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ notes: 'Hacked' });
      expect([403, 404]).toContain(patchInvA.status);

      const delInvA = await request(app.getHttpServer())
        .delete(`/api/v1/invoices/${invoiceBId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect([403, 404]).toContain(delInvA.status);

      const organizationsA = await request(app.getHttpServer())
        .get('/api/v1/organizations')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(organizationsA.status).toBe(200);
      expect(organizationsA.body.map((membership: { organization: { name: string } }) =>
        membership.organization.name,
      )).toEqual(['Org Alpha']);

      const settingsB = await request(app.getHttpServer())
        .patch('/api/v1/settings')
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ businessName: 'Beta Private Settings' });
      expect(settingsB.status).toBe(200);

      const settingsA = await request(app.getHttpServer())
        .get('/api/v1/settings')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(settingsA.status).toBe(200);
      expect(settingsA.body.businessName).not.toBe('Beta Private Settings');

      const draftLink = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${invoiceBId}/public-link`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(draftLink.status).toBe(400);

      const sentInvoiceB = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${invoiceBId}/status`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ status: 'SENT' });
      expect(sentInvoiceB.status).toBe(200);

      const firstLink = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${invoiceBId}/public-link`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(firstLink.status).toBe(200);
      const firstPublicRead = await request(app.getHttpServer())
        .get(`/api/v1/public/invoices/${firstLink.body.token}`);
      expect(firstPublicRead.status).toBe(200);
      expect(firstPublicRead.body.status).toBe('SENT');

      const invoiceAfterPublicGet = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${invoiceBId}`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(invoiceAfterPublicGet.body.status).toBe('SENT');

      const replacementLink = await request(app.getHttpServer())
        .get(`/api/v1/invoices/${invoiceBId}/public-link`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(replacementLink.status).toBe(200);
      const stalePublicRead = await request(app.getHttpServer())
        .get(`/api/v1/public/invoices/${firstLink.body.token}`);
      expect(stalePublicRead.status).toBe(404);

      const revokeLink = await request(app.getHttpServer())
        .delete(`/api/v1/invoices/${invoiceBId}/public-link`)
        .set('Authorization', `Bearer ${tokenB}`);
      expect(revokeLink.status).toBe(200);
      const revokedPublicRead = await request(app.getHttpServer())
        .get(`/api/v1/public/invoices/${replacementLink.body.token}`);
      expect(revokedPublicRead.status).toBe(404);

      const paidInvoiceB = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${invoiceBId}/status`)
        .set('Authorization', `Bearer ${tokenB}`)
        .send({ status: 'PAID' });
      expect(paidInvoiceB.status).toBe(200);

      const dashboardA = await request(app.getHttpServer())
        .get('/api/v1/dashboard/stats')
        .set('Authorization', `Bearer ${tokenA}`);
      const dashboardB = await request(app.getHttpServer())
        .get('/api/v1/dashboard/stats')
        .set('Authorization', `Bearer ${tokenB}`);
      expect(dashboardA.status).toBe(200);
      expect(dashboardB.status).toBe(200);
      expect(dashboardA.body.paidThisMonth.count).toBe(0);
      expect(dashboardB.body.paidThisMonth.count).toBe(1);

      const notificationsB = await request(app.getHttpServer())
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${tokenB}`);
      const notificationsA = await request(app.getHttpServer())
        .get('/api/v1/notifications')
        .set('Authorization', `Bearer ${tokenA}`);
      expect(notificationsB.status).toBe(200);
      expect(notificationsB.body.items).toHaveLength(1);
      expect(notificationsA.status).toBe(200);
      expect(notificationsA.body.items).toHaveLength(0);

      const crossTenantRead = await request(app.getHttpServer())
        .patch(`/api/v1/notifications/${notificationsB.body.items[0].id}/read`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(crossTenantRead.status).toBe(404);
    });
  });

  describe('4. Invoices: create, update draft, status change, block non-draft update/delete', () => {
    it('creates draft, updates draft, transitions status, and rejects non-draft update/delete with 400', async () => {
      const clientRes = await request(app.getHttpServer())
        .post('/api/v1/clients')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ name: 'Alpha Client' });
      expect(clientRes.status).toBe(201);

      const createRes = await request(app.getHttpServer())
        .post('/api/v1/invoices')
        .set('Authorization', `Bearer ${tokenA}`)
        .send({
          clientId: clientRes.body.id,
          invoiceNumber: 'INV-2026-0002',
          issueDate: '2026-11-26',
          dueDate: '2026-12-26',
          items: [{ description: 'Consulting', quantity: 2, unitPrice: 150 }],
        });
      expect(createRes.status).toBe(201);
      invoiceAId = createRes.body.id;

      const patchDraft = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${invoiceAId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ notes: 'Updated draft note' });
      expect(patchDraft.status).toBe(200);

      const statusRes = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${invoiceAId}/status`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ status: 'CANCELLED' });
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.status).toBe('CANCELLED');

      const patchNonDraft = await request(app.getHttpServer())
        .patch(`/api/v1/invoices/${invoiceAId}`)
        .set('Authorization', `Bearer ${tokenA}`)
        .send({ notes: 'Should fail' });
      expect(patchNonDraft.status).toBe(400);

      const delNonDraft = await request(app.getHttpServer())
        .delete(`/api/v1/invoices/${invoiceAId}`)
        .set('Authorization', `Bearer ${tokenA}`);
      expect(delNonDraft.status).toBe(400);
    });
  });

  describe('5. Validation: empty body, wrong types, extra fields return 400', () => {
    it('rejects invalid payloads across POST/PATCH endpoints with 400', async () => {
      // POST /auth/register
      expect(
        (await request(app.getHttpServer()).post('/api/v1/auth/register').send({})).status,
      ).toBe(400);
      expect(
        (
          await request(app.getHttpServer())
            .post('/api/v1/auth/register')
            .send({ email: 123, password: 'short', extraField: true })
        ).status,
      ).toBe(400);

      // POST /auth/login
      expect(
        (await request(app.getHttpServer()).post('/api/v1/auth/login').send({})).status,
      ).toBe(400);
      expect(
        (
          await request(app.getHttpServer())
            .post('/api/v1/auth/login')
            .send({ email: 'not-an-email', password: 123, extra: 'x' })
        ).status,
      ).toBe(400);

      // POST /clients
      expect(
        (
          await request(app.getHttpServer())
            .post('/api/v1/clients')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({})
        ).status,
      ).toBe(400);
      expect(
        (
          await request(app.getHttpServer())
            .post('/api/v1/clients')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({ name: 12345, unknownProp: 'nope' })
        ).status,
      ).toBe(400);

      // PATCH /clients/:id (extra field)
      expect(
        (
          await request(app.getHttpServer())
            .patch(`/api/v1/clients/${clientBId}`)
            .set('Authorization', `Bearer ${tokenB}`)
            .send({ unknownProp: 'nope' })
        ).status,
      ).toBe(400);

      // POST /invoices
      expect(
        (
          await request(app.getHttpServer())
            .post('/api/v1/invoices')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({})
        ).status,
      ).toBe(400);
      expect(
        (
          await request(app.getHttpServer())
            .post('/api/v1/invoices')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({ items: 'not-an-array', extraField: 1 })
        ).status,
      ).toBe(400);

      // PATCH /settings (extra field & wrong type)
      expect(
        (
          await request(app.getHttpServer())
            .patch('/api/v1/settings')
            .set('Authorization', `Bearer ${tokenA}`)
            .send({ defaultTaxRate: 'not-a-number', extraField: 'nope' })
        ).status,
      ).toBe(400);
    });
  });
});
