import { Module } from '@nestjs/common';
import { PassportModule } from '@nestjs/passport';
import { JwtModule } from '@nestjs/jwt';
import { jwtConfig } from '../../config/jwt.config';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { PasswordService } from './services/password.service';
import { EncryptionService } from './services/encryption.service';
import { AuthTokenStoreService } from './services/auth-token-store.service';
import { AuthSessionService } from './services/auth-session.service';
import { MfaService } from './services/mfa.service';
import { LocalStrategy } from './strategies/local.strategy';
import { JwtStrategy } from './strategies/jwt.strategy';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { AuditModule } from '../audit/audit.module';

@Module({
  imports: [UsersModule, NotificationsModule, AuditModule, PassportModule.register({ session: false }), JwtModule.registerAsync(jwtConfig())],
  controllers: [AuthController],
  providers: [
    AuthService,
    PasswordService,
    EncryptionService,
    AuthTokenStoreService,
    AuthSessionService,
    MfaService,
    LocalStrategy,
    JwtStrategy,
    LocalAuthGuard,
    JwtAuthGuard,
  ],
  // PasswordService, MfaService, and AuthTokenStoreService are exported for the admin auth
  // module: admin identity is separate, but the hashing, TOTP, and session-store mechanics
  // should have exactly one implementation.
  exports: [AuthService, AuthSessionService, JwtAuthGuard, PasswordService, MfaService, AuthTokenStoreService],
})
export class AuthModule {}
