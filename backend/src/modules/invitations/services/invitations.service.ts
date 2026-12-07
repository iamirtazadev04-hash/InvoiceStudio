import { createHash, randomBytes } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InvitationStatus, RoleCode } from '@prisma/client';
import { AppConfig } from '../../../config/configuration';
import { AuthenticatedUser } from '../../../common/guards/auth.guard';
import { PERMISSIONS } from '../../../common/constants/permissions.constants';
import { PrismaService } from '../../../database/prisma.service';
import { AuthMailService } from '../../auth/services/auth-mail.service';
import { AcceptInvitationDto } from '../dto/accept-invitation.dto';
import { CreateInvitationDto } from '../dto/create-invitation.dto';

const INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ORGANIZATION_ID = /^[\da-f]{8}-[\da-f]{4}-[\da-f]{4}-[\da-f]{4}-[\da-f]{12}$/i;

@Injectable()
export class InvitationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mail: AuthMailService,
    private readonly config: AppConfig,
  ) {}

  async list(user: AuthenticatedUser) {
    this.assertPermission(user, PERMISSIONS.MEMBERS_MANAGE);
    return this.prisma.invitation.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        roleCode: true,
        status: true,
        expiresAt: true,
        acceptedAt: true,
        createdAt: true,
      },
    });
  }

  async create(user: AuthenticatedUser, dto: CreateInvitationDto) {
    this.assertPermission(user, PERMISSIONS.MEMBERS_MANAGE);
    if (dto.roleCode === RoleCode.OWNER) {
      throw new ForbiddenException('Ownership is transferred from the member list');
    }
    if (
      user.roleCode.toUpperCase() !== RoleCode.OWNER &&
      dto.roleCode === RoleCode.ADMIN
    ) {
      throw new ForbiddenException('Only owners can invite administrators');
    }

    const email = dto.email.trim().toLowerCase();
    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existingUser) {
      const membership = await this.prisma.organizationMember.findUnique({
        where: {
          organizationId_userId: {
            organizationId: user.organizationId,
            userId: existingUser.id,
          },
        },
        select: { id: true },
      });
      if (membership) throw new ConflictException('This user is already a workspace member');
    }

    const existingInvitation = await this.prisma.invitation.findFirst({
      where: {
        organizationId: user.organizationId,
        email,
        status: InvitationStatus.PENDING,
        expiresAt: { gt: new Date() },
      },
      select: { id: true },
    });
    if (existingInvitation) {
      throw new ConflictException('A pending invitation already exists for this email');
    }

    const token = `${user.organizationId}.${randomBytes(32).toString('base64url')}`;
    const invitation = await this.prisma.invitation.create({
      data: {
        organizationId: user.organizationId,
        email,
        roleCode: dto.roleCode,
        tokenHash: this.hash(token),
        invitedById: user.userId,
        expiresAt: new Date(Date.now() + INVITATION_TTL_MS),
      },
      select: { id: true, organizationId: true, email: true, expiresAt: true },
    });

    const invitationUrl = new URL('/accept-invitation', this.config.appPublicUrl);
    invitationUrl.searchParams.set('token', token);
    try {
      await this.mail.sendEmail({
        organizationId: user.organizationId,
        to: email,
        subject: 'You have been invited to a workspace',
        text: `You have been invited to join a workspace. Sign in, then accept the invitation: ${invitationUrl.toString()}`,
        html: `<p>You have been invited to join a workspace.</p><p><a href="${invitationUrl.toString()}">Accept invitation</a></p>`,
      });
    } catch (error) {
      await this.prisma.invitation.updateMany({
        where: {
          id: invitation.id,
          organizationId: user.organizationId,
          status: InvitationStatus.PENDING,
        },
        data: { status: InvitationStatus.REVOKED },
      });
      throw error;
    }

    return invitation;
  }

  async accept(user: AuthenticatedUser, dto: AcceptInvitationDto) {
    const [organizationId] = dto.token.split('.');
    if (!organizationId || !ORGANIZATION_ID.test(organizationId)) {
      throw new NotFoundException('Invitation not found or expired');
    }

    return this.prisma.withOrganization(
      organizationId,
      user.userId,
      async (transaction) => {
        const account = await transaction.user.findUnique({
          where: { id: user.userId },
          select: { email: true, status: true },
        });
        const tokenHash = this.hash(dto.token);
        const invitation = await transaction.invitation.findFirst({
          where: {
            organizationId,
            tokenHash,
            status: InvitationStatus.PENDING,
            expiresAt: { gt: new Date() },
          },
          select: { id: true, email: true, roleCode: true },
        });
        if (
          !account ||
          account.status !== 'ACTIVE' ||
          !invitation ||
          invitation.email.toLowerCase() !== account.email.toLowerCase()
        ) {
          throw new NotFoundException('Invitation not found or expired');
        }

        const existingMembership = await transaction.organizationMember.findUnique({
          where: {
            organizationId_userId: { organizationId, userId: user.userId },
          },
          select: { id: true },
        });
        if (existingMembership) {
          throw new ConflictException('You are already a workspace member');
        }

        const role = await transaction.role.findUnique({
          where: { code: invitation.roleCode },
          select: { id: true },
        });
        if (!role) throw new Error('The invited role is not configured');

        const claimed = await transaction.invitation.updateMany({
          where: {
            id: invitation.id,
            organizationId,
            tokenHash,
            status: InvitationStatus.PENDING,
            expiresAt: { gt: new Date() },
          },
          data: {
            status: InvitationStatus.ACCEPTED,
            acceptedAt: new Date(),
          },
        });
        if (claimed.count !== 1) {
          throw new NotFoundException('Invitation not found or expired');
        }

        await transaction.organizationMember.create({
          data: { organizationId, userId: user.userId, roleId: role.id },
        });
        return { organizationId, roleCode: invitation.roleCode };
      },
    );
  }

  async revoke(user: AuthenticatedUser, id: string) {
    this.assertPermission(user, PERMISSIONS.MEMBERS_MANAGE);
    const result = await this.prisma.invitation.updateMany({
      where: {
        id,
        organizationId: user.organizationId,
        status: InvitationStatus.PENDING,
      },
      data: { status: InvitationStatus.REVOKED },
    });
    if (result.count !== 1) throw new NotFoundException('Pending invitation not found');
    return { id, status: InvitationStatus.REVOKED };
  }

  private assertPermission(user: AuthenticatedUser, permission: string): void {
    if (!user.permissions.includes(permission)) {
      throw new ForbiddenException('You do not have permission to manage workspace members');
    }
  }

  private hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}
