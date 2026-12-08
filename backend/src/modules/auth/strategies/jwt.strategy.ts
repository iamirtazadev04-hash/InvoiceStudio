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

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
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
    const session = await this.prisma.withOrganization(
      organizationId,
      userId,
      async (transaction) => {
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
                        permissions: {
                          select: { permission: { select: { key: true } } },
                        },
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

    return {
      userId: session.userId,
      sessionId: session.id,
      organizationId,
      roleCode: membership.role.code,
      permissions,
    };
  }

}
