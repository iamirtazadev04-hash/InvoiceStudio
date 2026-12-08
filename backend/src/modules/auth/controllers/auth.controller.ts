import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AppConfig } from '../../../config/configuration';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../../common/decorators/permissions.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { AuthenticatedUser } from '../../../common/guards/auth.guard';
import { CSRF_COOKIE_NAME } from '../../../common/middleware/origin-csrf.middleware';
import { toPublicAuthResult } from './auth-response';
import { AuthService, AuthResult } from '../services/auth.service';
import { LoginDto } from '../dto/login.dto';
import { RegisterDto } from '../dto/register.dto';
import { EmailDto } from '../dto/email.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { VerificationTokenDto } from '../dto/verification-token.dto';
import { FirebaseSocialLoginDto } from '../dto/firebase-social-login.dto';
import { DeleteAccountDto } from '../dto/delete-account.dto';
import { SwitchOrganizationDto } from '../../organizations/dto/switch-organization.dto';

const SESSION_MARKER_COOKIE = 'invoicestudio_session_marker';

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly config: AppConfig,
  ) {}

  @Public()
  @Post('register')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async register(
    @Body() dto: RegisterDto,
  ) {
    return this.auth.register(dto);
  }

  @Public()
  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  verifyEmail(@Body() dto: VerificationTokenDto) {
    return this.auth.verifyEmail(dto);
  }

  @Public()
  @Post('resend-verification')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  resendVerificationEmail(@Body() dto: EmailDto) {
    return this.auth.resendVerificationEmail(dto);
  }

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  requestPasswordReset(@Body() dto: EmailDto) {
    return this.auth.requestPasswordReset(dto);
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.auth.resetPassword(dto);
  }

  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async login(
    @Body() dto: LoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.login(dto, this.requestMetadata(request));
    this.setRefreshCookie(response, result);
    return this.publicResult(result);
  }

  @Public()
  @Post('social-login')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async socialLogin(
    @Body() dto: FirebaseSocialLoginDto,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.socialLogin(dto, this.requestMetadata(request));
    this.setRefreshCookie(response, result);
    return this.publicResult(result);
  }

  @Public()
  @Get('csrf-token')
  csrfToken(@Res({ passthrough: true }) response: Response) {
    const token = randomBytes(32).toString('hex');
    response.cookie(CSRF_COOKIE_NAME, token, {
      httpOnly: false,
      secure: this.isCookieSecure(),
      sameSite: this.cookieSameSite(),
      path: '/api/v1/auth',
      maxAge: 15 * 60 * 1000,
    });
    return { csrfToken: token };
  }

  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    try {
      const result = await this.auth.refresh(
        request.cookies?.[this.config.refreshCookieName] as string | undefined,
        this.requestMetadata(request),
      );
      this.setRefreshCookie(response, result);
      return this.publicResult(result);
    } catch (error) {
      if (error instanceof UnauthorizedException) this.clearRefreshCookie(response);
      throw error;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    const authHeader = request.get('authorization');
    const bearerMatch = authHeader?.match(/^Bearer\s+(.+)$/i);
    const bearerToken = bearerMatch?.[1]?.trim();
    const refreshToken = request.cookies?.[this.config.refreshCookieName] as
      | string
      | undefined;
    try {
      await this.auth.logoutFromTokens(bearerToken, refreshToken);
    } finally {
      this.clearRefreshCookie(response);
    }
  }

  @Post('change-password')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @RequirePermissions()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  changePassword(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: ChangePasswordDto,
  ) {
    return this.auth.changePassword(user.userId, user.sessionId, dto);
  }

  @Get('sessions')
  @ApiBearerAuth()
  @RequirePermissions()
  listActiveSessions(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.listActiveSessions(user.userId, user.sessionId);
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @RequirePermissions()
  async logoutAll(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logoutAll(user.userId);
    this.clearRefreshCookie(response);
  }

  @Post('logout-other-devices')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @RequirePermissions()
  async logoutOtherDevices(
    @CurrentUser() user: AuthenticatedUser,
  ): Promise<void> {
    await this.auth.logoutOtherDevices(user.userId, user.sessionId);
  }

  @Delete('sessions/:sessionId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @RequirePermissions()
  async revokeSession(
    @CurrentUser() user: AuthenticatedUser,
    @Param('sessionId', new ParseUUIDPipe({ version: '4' })) sessionId: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.revokeSession(user.userId, sessionId);
    if (sessionId === user.sessionId) {
      this.clearRefreshCookie(response);
    }
  }

  @Get('me')
  @ApiBearerAuth()
  @RequirePermissions()
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
  }

  @Get('me/export')
  @RequirePermissions()
  exportPersonalData(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.exportPersonalData(user.userId);
  }

  @Delete('account')
  @RequirePermissions()
  deleteAccount(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: DeleteAccountDto,
  ) {
    return this.auth.deleteAccount(user.userId, dto.confirmationEmail);
  }

  @Post('switch-organization')
  @RequirePermissions()
  switchOrganization(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: SwitchOrganizationDto,
  ) {
    return this.auth.switchOrganization(user, dto.organizationId);
  }

  private publicResult(result: AuthResult) {
    return toPublicAuthResult(result);
  }

  private requestMetadata(request: Request) {
    return {
      ip: request.ip,
      userAgent: request.get('user-agent')?.slice(0, 500),
    };
  }

  private cookieSameSite(): 'strict' | 'lax' | 'none' {
    return this.config.cookieSameSite ?? (this.config.isProduction ? 'none' : 'lax');
  }

  private isCookieSecure(): boolean {
    return this.config.isProduction || this.cookieSameSite() === 'none';
  }

  private setRefreshCookie(response: Response, result: AuthResult): void {
    const defaultMaxAge = this.config.refreshTokenTtlDays * 24 * 60 * 60 * 1000;
    const maxAge = result.sessionExpiresAt
      ? Math.max(0, Math.min(defaultMaxAge, result.sessionExpiresAt.getTime() - Date.now()))
      : defaultMaxAge;
    response.cookie(this.config.refreshCookieName, result.refreshToken, {
      httpOnly: true,
      secure: this.isCookieSecure(),
      sameSite: this.cookieSameSite(),
      path: '/api/v1/auth',
      maxAge,
    });
    response.cookie(SESSION_MARKER_COOKIE, '1', {
      httpOnly: true,
      secure: this.isCookieSecure(),
      sameSite: this.cookieSameSite(),
      path: '/',
      maxAge,
    });
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie(this.config.refreshCookieName, {
      httpOnly: true,
      secure: this.isCookieSecure(),
      sameSite: this.cookieSameSite(),
      path: '/api/v1/auth',
    });
    response.clearCookie(SESSION_MARKER_COOKIE, {
      httpOnly: true,
      secure: this.isCookieSecure(),
      sameSite: this.cookieSameSite(),
      path: '/',
    });
  }
}
