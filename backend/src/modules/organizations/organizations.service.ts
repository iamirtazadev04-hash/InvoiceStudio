import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { PrismaService } from '../../database/prisma.service';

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

    return this.prisma.organization.update({
      where: { id: organizationId },
      data: { name },
      select: { id: true, name: true, slug: true, defaultCurrency: true },
    });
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
      return { organizationId, businessName, brandTagline: settings.brandTagline ?? '' };
    });
  }

  private assertBrandingPermission(user: AuthenticatedUser) {
    if (!['OWNER', 'ADMIN'].includes(user.roleCode.toUpperCase())) {
      throw new ForbiddenException('Only workspace owners and admins can edit branding');
    }
  }
}
