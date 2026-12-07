import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { RoleCode, UserStatus } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { DEFAULT_ROLE_PERMISSIONS } from '../../../common/constants/roles.constants';
import { AppConfig } from '../../../config/configuration';
import { AuthenticatedUser } from '../../../common/guards/auth.guard';
import { PrismaService } from '../../../database/prisma.service';

interface AccessTokenPayload {
  sub?: unknown;
  sid?: unknown;
  org?: unknown;
}

interface CachedMembership {
  roleCode: RoleCode;
  permissions: string[];
  expiresAt: number;
}

const MEMBERSHIP_CACHE_TTL_MS = 60_000;
const MAX_MEMBERSHIP_CACHE_SIZE = 5_000;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  private readonly membershipCache = new Map<string, CachedMembership>();

  constructor(
    config: AppConfig,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      algorithms: ['HS256'],
      secretOrKey: config.accessTokenSecret,
    });
  }

  invalidateMembershipCache(userId: string, organizationId?: string): void {
    if (organizationId) {
      this.membershipCache.delete(`${userId}:${organizationId}`);
      return;
    }
    const prefix = `${userId}:`;
    for (const key of this.membershipCache.keys()) {
      if (key.startsWith(prefix)) {
        this.membershipCache.delete(key);
      }
    }
  }

  async validate(payload: AccessTokenPayload): Promise<AuthenticatedUser> {
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.sid !== 'string' ||
      typeof payload.org !== 'string'
    ) {
      throw new UnauthorizedException('The access token is invalid');
    }

    const userId = payload.sub;
    const sessionId = payload.sid;
    const organizationId = payload.org;
    const now = new Date();
    const cacheKey = `${userId}:${organizationId}`;
    const cached = this.getCachedMembership(cacheKey);

    const session = await this.prisma.withOrganization(
      organizationId,
      userId,
      async (transaction) => {
        if (cached) {
          return await transaction.session.findFirst({
            where: {
              id: sessionId,
              userId,
              organizationId,
              revokedAt: null,
              expiresAt: { gt: now },
              user: {
                status: UserStatus.ACTIVE,
                emailVerifiedAt: { not: null },
              },
            },
            select: {
              id: true,
              userId: true,
              absoluteExpiresAt: true,
            },
          });
        }

        return await transaction.session.findFirst({
          where: {
            id: sessionId,
            userId,
            organizationId,
            revokedAt: null,
            expiresAt: { gt: now },
            user: {
              status: UserStatus.ACTIVE,
              emailVerifiedAt: { not: null },
            },
          },
          select: {
            id: true,
            userId: true,
            absoluteExpiresAt: true,
            user: {
              select: {
                memberships: {
                  where: { organizationId },
                  select: {
                    role: {
                      select: {
                        code: true,
                      },
                    },
                  },
                },
              },
            },
          },
        });
      },
    );

    if (!session || (session.absoluteExpiresAt && session.absoluteExpiresAt <= now)) {
      throw new UnauthorizedException('The session is no longer active');
    }

    if (cached) {
      return {
        userId: session.userId,
        sessionId: session.id,
        organizationId,
        roleCode: cached.roleCode,
        permissions: cached.permissions,
      };
    }

    const membership = (
      session as {
        user?: {
          memberships?: Array<{
            role: { code: RoleCode; permissions?: Array<{ permission: { key: string } }> };
          }>;
        };
      }
    ).user?.memberships?.[0];
    if (!membership) {
      throw new UnauthorizedException('The session is no longer active');
    }

    const permissions = membership.role.permissions
      ? membership.role.permissions.map((item) => item.permission.key)
      : (DEFAULT_ROLE_PERMISSIONS[membership.role.code] ?? []);

    this.setCachedMembership(cacheKey, {
      roleCode: membership.role.code,
      permissions,
      expiresAt: Date.now() + MEMBERSHIP_CACHE_TTL_MS,
    });

    return {
      userId: session.userId,
      sessionId: session.id,
      organizationId,
      roleCode: membership.role.code,
      permissions,
    };
  }

  private getCachedMembership(key: string): CachedMembership | undefined {
    const entry = this.membershipCache.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= Date.now()) {
      this.membershipCache.delete(key);
      return undefined;
    }
    return entry;
  }

  private setCachedMembership(key: string, value: CachedMembership): void {
    if (this.membershipCache.size >= MAX_MEMBERSHIP_CACHE_SIZE) {
      const oldestKey = this.membershipCache.keys().next().value;
      if (oldestKey) this.membershipCache.delete(oldestKey);
    }
    this.membershipCache.set(key, value);
  }
}
