import { Body, Controller, Get, Patch } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/permissions.decorator';
import { PERMISSIONS } from '../../common/constants/permissions.constants';
import { AuthenticatedUser } from '../../common/guards/auth.guard';
import { SettingsService } from './settings.service';
import { UpdateSettingsDto } from './dto/update-settings.dto';
import { UpdateEmailSettingsDto } from './dto/update-email-settings.dto';

@ApiTags('Settings')
@ApiBearerAuth()
@Controller('settings')
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_READ)
  getSettings(@CurrentUser() user: AuthenticatedUser) {
    return this.settingsService.getSettings(user);
  }

  @Patch()
  @RequirePermissions(PERMISSIONS.ORGANIZATION_WRITE)
  updateSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateSettingsDto,
  ) {
    return this.settingsService.updateSettings(user, dto);
  }

  @Get('email')
  @RequirePermissions(PERMISSIONS.ORGANIZATION_READ)
  getEmailSettings(@CurrentUser() user: AuthenticatedUser) {
    return this.settingsService.getEmailSettings(user);
  }

  @Patch('email')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @RequirePermissions(PERMISSIONS.ORGANIZATION_WRITE)
  updateEmailSettings(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateEmailSettingsDto,
  ) {
    return this.settingsService.updateEmailSettings(user, dto);
  }
}
