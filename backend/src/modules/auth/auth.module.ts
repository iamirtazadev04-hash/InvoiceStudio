import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { ConfigurationModule } from '../../config/configuration.module';
import { AuthController } from './controllers/auth.controller';
import { AuthService } from './services/auth.service';
import { AuthMailService } from './services/auth-mail.service';
import { SessionCleanupService } from './services/session-cleanup.service';
import { JwtStrategy } from './strategies/jwt.strategy';

@Module({
  imports: [ConfigurationModule, PassportModule.register({ session: false })],
  controllers: [AuthController],
  providers: [AuthService, AuthMailService, JwtStrategy, SessionCleanupService],
  exports: [AuthService, AuthMailService, SessionCleanupService],
})
export class AuthModule {}