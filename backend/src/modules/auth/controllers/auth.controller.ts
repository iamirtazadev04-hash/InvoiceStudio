import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Request, Response } from 'express';
import { AppConfig } from '../../../config/configuration';
import { CurrentUser } from '../../../common/decorators/current-user.decorator';
import { Public } from '../../../common/decorators/public.decorator';
import { AuthenticatedUser } from '../../../common/guards/auth.guard';
import { CSRF_COOKIE_NAME } from '../../../common/middleware/origin-csrf.middleware';
import { toPublicAuthResult } from './auth-response';
import { AuthService, AuthResult } from '../services/auth.service';
import { LoginDto } from '../dto/login.dto';
import { RegisterDto } from '../dto/register.dto';
import { EmailDto } from '../dto/email.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { VerificationTokenDto } from '../dto/verification-token.dto';
import { FirebaseSocialLoginDto } from '../dto/firebase-social-login.dto';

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
      secure: this.config.isProduction,
      sameSite: 'strict',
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
    const result = await this.auth.refresh(
      request.cookies?.[this.config.refreshCookieName] as string | undefined,
      this.requestMetadata(request),
    );
    this.setRefreshCookie(response, result);
    return this.publicResult(result);
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  async logout(
    @CurrentUser() user: AuthenticatedUser,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    await this.auth.logout(user.sessionId);
    this.clearRefreshCookie(response);
  }

  @Get('me')
  @ApiBearerAuth()
  me(@CurrentUser() user: AuthenticatedUser) {
    return user;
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

  private setRefreshCookie(response: Response, result: AuthResult): void {
    response.cookie(this.config.refreshCookieName, result.refreshToken, {
      httpOnly: true,
      secure: this.config.isProduction,
      sameSite: 'strict',
      path: '/',
      maxAge: this.config.refreshTokenTtlDays * 24 * 60 * 60 * 1000,
    });
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie(this.config.refreshCookieName, {
      httpOnly: true,
      secure: this.config.isProduction,
      sameSite: 'strict',
      path: '/',
    });
  }
}
