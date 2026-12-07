import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { OrganizationsService } from './organizations.service';
import { UpdateOrganizationDto } from './dto/update-organization.dto';
import { UpdateBrandingDto } from './dto/update-branding.dto';
import { UpdateMemberRoleDto } from './dto/update-member-role.dto';

@ApiTags('Organizations')
@ApiBearerAuth()
@Controller('organizations')
export class OrganizationsController {
  constructor(private readonly organizations: OrganizationsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_READ)
  listForUser(@CurrentUser() user: AuthenticatedUser) {
    return this.organizations.listForUser(user);
  }

  @Patch('branding')
  @RequirePermissions(PERMISSIONS.ORGANIZATION_WRITE)
  updateBranding(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateBrandingDto) {
    return this.organizations.updateBranding(user, dto.name, dto.brandTagline);
  }

  @Patch(':id')
  @RequirePermissions(PERMISSIONS.ORGANIZATION_WRITE)
  update(
    @CurrentUser() user: AuthenticatedUser,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOrganizationDto,
  ) {
    return this.organizations.updateName(user, id, dto.name);
  }

  @Get('members')
  @RequirePermissions(PERMISSIONS.MEMBERS_MANAGE)
  listMembers(@CurrentUser() user: AuthenticatedUser) {
    return this.organizations.listMembers(user);
  }

  @Patch('members/:memberId/role')
  @RequirePermissions(PERMISSIONS.MEMBERS_MANAGE)
  updateMemberRole(
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', ParseUUIDPipe) memberId: string,
    @Body() dto: UpdateMemberRoleDto,
  ) {
    return this.organizations.updateMemberRole(user, memberId, dto);
  }

  @Delete('members/:memberId')
  @RequirePermissions(PERMISSIONS.MEMBERS_MANAGE)
  removeMember(
    @CurrentUser() user: AuthenticatedUser,
    @Param('memberId', ParseUUIDPipe) memberId: string,
  ) {
    return this.organizations.removeMember(user, memberId);
  }

  @Delete('current/membership')
  @RequirePermissions()
  leaveCurrentWorkspace(@CurrentUser() user: AuthenticatedUser) {
    return this.organizations.leaveCurrentWorkspace(user);
  }

}
