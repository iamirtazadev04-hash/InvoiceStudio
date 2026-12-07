import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { RoleCode } from '@prisma/client';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

@Injectable()
export class OrganizationsService {
  constructor(private readonly prisma: PrismaService) {}

  listForUser(user: AuthenticatedUser) {
    return this.prisma.organizationMember.findMany({
      where: { userId: user.userId },
      orderBy: { joinedAt: 'asc' },
      select: {
        organization: {
          select: { id: true, name: true, slug: true, defaultCurrency: true },
        },
        role: { select: { code: true, name: true } },
      },
    });
  }

  updateName(user: AuthenticatedUser, organizationId: string, name: string) {
    this.assertBrandingPermission(user);
    if (organizationId !== user.organizationId) {
      throw new NotFoundException('Organization not found');
    }

    return this.prisma.$transaction(async (transaction) => {
      const organization = await transaction.organization.update({
        where: { id: organizationId },
        data: { name },
        select: { id: true, name: true, slug: true, defaultCurrency: true },
      });
      await transaction.workspaceSettings.updateMany({
        where: { organizationId },
        data: { businessName: name.trim() },
      });
      return organization;
    });
  }

  listMembers(user: AuthenticatedUser) {
    return this.prisma.organizationMember.findMany({
      where: { organizationId: user.organizationId },
      orderBy: { joinedAt: 'asc' },
      select: {
        id: true,
        joinedAt: true,
        user: { select: { id: true, email: true, fullName: true, status: true } },
        role: { select: { code: true, name: true } },
      },
    });
  }

  async updateMemberRole(
    user: AuthenticatedUser,
    memberId: string,
    dto: UpdateMemberRoleDto,
  ) {
    const target = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId: user.organizationId },
      select: {
        id: true,
        role: { select: { code: true } },
      },
    });
    if (!target) throw new NotFoundException('Workspace member not found');

    const isOwner = user.roleCode === RoleCode.OWNER;
    if (
      !isOwner &&
      (dto.roleCode === RoleCode.OWNER ||
        dto.roleCode === RoleCode.ADMIN ||
        target.role.code === RoleCode.OWNER ||
        target.role.code === RoleCode.ADMIN)
    ) {
      throw new ForbiddenException('Only owners can manage administrator roles');
    }

    if (
      target.role.code === RoleCode.OWNER &&
      dto.roleCode !== RoleCode.OWNER
    ) {
      const ownerCount = await this.prisma.organizationMember.count({
        where: {
          organizationId: user.organizationId,
          role: { code: RoleCode.OWNER },
        },
      });
      if (ownerCount <= 1) {
        throw new ConflictException('A workspace must keep at least one owner');
      }
    }

    const role = await this.prisma.role.findUnique({
      where: { code: dto.roleCode },
      select: { id: true },
    });
    if (!role) throw new NotFoundException('Role not found');

    return this.prisma.organizationMember.update({
      where: { id: memberId, organizationId: user.organizationId },
      data: { roleId: role.id },
      select: {
        id: true,
        role: { select: { code: true, name: true } },
        user: { select: { id: true, email: true, fullName: true } },
      },
    });
  }

  async removeMember(user: AuthenticatedUser, memberId: string) {
    const target = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId: user.organizationId },
      select: {
        id: true,
        userId: true,
        role: { select: { code: true } },
      },
    });
    if (!target) throw new NotFoundException('Workspace member not found');
    if (target.userId === user.userId) {
      throw new ConflictException('Use the leave-workspace endpoint to remove yourself');
    }
    if (
      user.roleCode !== RoleCode.OWNER &&
      (target.role.code === RoleCode.OWNER || target.role.code === RoleCode.ADMIN)
    ) {
      throw new ForbiddenException('Only owners can remove administrators');
    }
    if (target.role.code === RoleCode.OWNER) {
      const ownerCount = await this.prisma.organizationMember.count({
        where: {
          organizationId: user.organizationId,
          role: { code: RoleCode.OWNER },
        },
      });
      if (ownerCount <= 1) {
        throw new ConflictException('A workspace must keep at least one owner');
      }
    }

    await this.prisma.organizationMember.delete({
      where: { id: memberId, organizationId: user.organizationId },
    });
    return { id: memberId, removed: true };
  }

  async leaveCurrentWorkspace(user: AuthenticatedUser) {
    const memberships = await this.prisma.withUser(user.userId, (transaction) =>
      transaction.organizationMember.findMany({
        where: { userId: user.userId },
        orderBy: { joinedAt: 'asc' },
        select: {
          organizationId: true,
          role: { select: { code: true } },
        },
      }),
    );
    const current = memberships.find(
      (membership) => membership.organizationId === user.organizationId,
    );
    if (!current) throw new NotFoundException('Workspace membership not found');
    if (current.role.code === RoleCode.OWNER) {
      throw new ConflictException('Transfer workspace ownership before leaving');
    }

    const next = memberships.find(
      (membership) => membership.organizationId !== user.organizationId,
    );
    if (!next) {
      throw new ConflictException('You cannot leave your only workspace');
    }

    return this.prisma.withOrganization(
      user.organizationId,
      user.userId,
      async (transaction) => {
        const removed = await transaction.organizationMember.deleteMany({
          where: {
            organizationId: user.organizationId,
            userId: user.userId,
          },
        });
        if (removed.count !== 1) {
          throw new NotFoundException('Workspace membership not found');
        }
        await transaction.session.updateMany({
          where: {
            id: user.sessionId,
            userId: user.userId,
            organizationId: user.organizationId,
            revokedAt: null,
          },
          data: { organizationId: next.organizationId },
        });
        return {
          leftOrganizationId: user.organizationId,
          organizationId: next.organizationId,
        };
      },
    );
  }

  async updateBranding(user: AuthenticatedUser, name: string, brandTagline: string) {
    this.assertBrandingPermission(user);
    const organizationId = user.organizationId;
    const businessName = name.trim();
    const tagline = brandTagline.trim();

    return this.prisma.$transaction(async (transaction) => {
      await transaction.organization.update({
        where: { id: organizationId },
        data: { name: businessName },
      });
      const settings = await transaction.workspaceSettings.upsert({
        where: { organizationId },
        create: {
          organizationId,
          businessName,
          brandTagline: tagline || null,
        },
        update: { businessName, brandTagline: tagline || null },
        select: { brandTagline: true },
      });
      return {
        organizationId,
        businessName,
        brandTagline: settings.brandTagline ?? '',
      };
    });
  }

  private assertBrandingPermission(user: AuthenticatedUser) {
    if (!user.permissions.includes(PERMISSIONS.ORGANIZATION_WRITE)) {
      throw new ForbiddenException(
        'You do not have permission to edit workspace branding',
      );
    }
  }
}
