import { UnauthorizedException } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  it('loads current membership permissions on each request and rejects revoked sessions immediately', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        id: 'session-1',
        userId: 'user-1',
        absoluteExpiresAt: new Date(Date.now() + 60_000),
        user: {
          memberships: [{ role: { code: RoleCode.OWNER, permissions: [{ permission: { key: 'invoices:write' } }] } }],
        },
      })
      .mockResolvedValueOnce({
        id: 'session-1',
        userId: 'user-1',
        absoluteExpiresAt: new Date(Date.now() + 60_000),
        user: {
          memberships: [{ role: { code: RoleCode.MEMBER, permissions: [{ permission: { key: 'invoices:read' } }] } }],
        },
      });

    const prisma = {
      withOrganization: jest.fn((_orgId: string, _userId: string, cb: (tx: any) => any) =>
        cb({ session: { findFirst } }),
      ),
    } as any;
    const config = { accessTokenSecret: 'secret-at-least-32-characters-long' } as any;
    const strategy = new JwtStrategy(config, prisma);

    const first = await strategy.validate({
      sub: 'user-1',
      sid: 'session-1',
      org: 'org-1',
    });
    expect(first.roleCode).toBe(RoleCode.OWNER);
    expect(first.permissions.length).toBeGreaterThan(0);
    expect(findFirst.mock.calls[0][0].select.user).toBeDefined();

    const second = await strategy.validate({
      sub: 'user-1',
      sid: 'session-1',
      org: 'org-1',
    });
    expect(second.roleCode).toBe(RoleCode.MEMBER);
    expect(second.permissions).toEqual(['invoices:read']);
    expect(findFirst.mock.calls[1][0].select.user).toBeDefined();

    // A revoked session is rejected even if the access JWT is not expired.
    findFirst.mockResolvedValueOnce(null);
    await expect(
      strategy.validate({ sub: 'user-1', sid: 'session-1', org: 'org-1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(findFirst.mock.calls[2][0].where).toEqual(
      expect.objectContaining({ revokedAt: null }),
    );
  });
});
