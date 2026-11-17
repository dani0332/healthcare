import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PassportModule } from '@nestjs/passport';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { JwtModule } from '@nestjs/jwt';
import { jwtConfig } from '../../config/jwt.config';
import { UsersModule } from '../users/users.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { SubscriptionsModule } from '../subscriptions/subscriptions.module';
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
import { PlatformConfigModule } from '../platform-config/platform-config.module';
import { CustomerAccessGuard } from '../../common/guards/customer-access.guard';

@Module({
  imports: [
    // One row, read by registration to apply an invitation's email lock. The circle
    // module imports this one, so the service cannot be injected the usual way.
    TypeOrmModule.forFeature([CareCircleMemberEntity]),
    UsersModule,
    NotificationsModule,
    SubscriptionsModule,
    AuditModule,
    // Supplies FeatureFlagsService to CustomerAccessGuard, which closes sign-in and
    // registration during a pre-launch phase. PlatformConfigModule is a leaf module.
    PlatformConfigModule,
    PassportModule.register({ session: false }),
    JwtModule.registerAsync(jwtConfig()),
  ],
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
    CustomerAccessGuard,
  ],
  // PasswordService, MfaService, and AuthTokenStoreService are exported for the admin auth
  // module: admin identity is separate, but the hashing, TOTP, and session-store mechanics
  // should have exactly one implementation.
  exports: [AuthService, AuthSessionService, JwtAuthGuard, PasswordService, MfaService, AuthTokenStoreService],
})
export class AuthModule {}
