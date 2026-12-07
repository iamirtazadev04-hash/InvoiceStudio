import { UnauthorizedException } from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  it('avoids deep role/permission joins on repeated requests while checking session status', async () => {
    const findFirst = jest
      .fn()
      .mockResolvedValueOnce({
        id: 'session-1',
        userId: 'user-1',
        absoluteExpiresAt: new Date(Date.now() + 60_000),
        user: {
          memberships: [{ role: { code: RoleCode.OWNER } }],
        },
      })
      .mockResolvedValueOnce({
        id: 'session-1',
        userId: 'user-1',
        absoluteExpiresAt: new Date(Date.now() + 60_000),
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
    expect(findFirst.mock.calls[0][0].include).toBeUndefined();
    expect(findFirst.mock.calls[0][0].select.user).toBeDefined();

    // Second request uses cached membership without querying user/memberships/roles/permissions
    const second = await strategy.validate({
      sub: 'user-1',
      sid: 'session-1',
      org: 'org-1',
    });
    expect(second.permissions).toEqual(first.permissions);
    expect(findFirst.mock.calls[1][0].select.user).toBeUndefined();

    // Expired absoluteExpiresAt is rejected immediately
    findFirst.mockResolvedValueOnce({
      id: 'session-1',
      userId: 'user-1',
      absoluteExpiresAt: new Date(Date.now() - 1_000),
    });
    await expect(
      strategy.validate({ sub: 'user-1', sid: 'session-1', org: 'org-1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });
});
