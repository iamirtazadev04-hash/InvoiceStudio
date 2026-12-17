import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { AdminService } from './admin.service';
import { SuperAdminGuard } from './super-admin.guard';

@ApiTags('Admin')
@ApiBearerAuth()
@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  /** Which admin pages the signed-in user may open. Any signed-in user may ask. */
  @Get('access')
  @RequirePermissions()
  access(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.access(user);
  }

  @Get('workspace')
  @RequirePermissions(PERMISSIONS.MEMBERS_MANAGE)
  workspace(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.workspace(user);
  }

  @Get('system/overview')
  @RequirePermissions()
  @UseGuards(SuperAdminGuard)
  overview(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.overview(user);
  }

  @Get('system/stats')
  @RequirePermissions()
  @UseGuards(SuperAdminGuard)
  stats(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.stats(user);
  }

  @Get('system/reminders')
  @RequirePermissions()
  @UseGuards(SuperAdminGuard)
  reminders(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.reminders(user);
  }

  @Get('system/users')
  @RequirePermissions()
  @UseGuards(SuperAdminGuard)
  users(@CurrentUser() user: AuthenticatedUser, @Query('search') search?: string) {
    return this.admin.users(user, typeof search === 'string' ? search : undefined);
  }

  @Get('system/logins')
  @RequirePermissions()
  @UseGuards(SuperAdminGuard)
  logins(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.logins(user);
  }

  @Get('system/workspaces')
  @RequirePermissions()
  @UseGuards(SuperAdminGuard)
  workspaces(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.workspaces(user);
  }

  @Get('system/invoices')
  @RequirePermissions()
  @UseGuards(SuperAdminGuard)
  invoices(@CurrentUser() user: AuthenticatedUser) {
    return this.admin.invoices(user);
  }
}
