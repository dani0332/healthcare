import { Module, forwardRef } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { TypeOrmModule } from '@nestjs/typeorm';
import { jwtConfig } from '../../config/jwt.config';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AuthModule } from '../auth/auth.module';
import { AdminAccessModule } from '../admin-access/admin-access.module';
import { AdminUserEntity } from '../admin-access/entities/admin-user.entity';
import { AdminAuthController } from './admin-auth.controller';
import { AdminAuthService } from './admin-auth.service';
import { AdminJwtStrategy } from './strategies/admin-jwt.strategy';
import { AdminSessionService } from './services/admin-session.service';

/**
 * Admin authentication. Registers the `admin-jwt` passport strategy, which any module can
 * then reference via `AuthGuard(ADMIN_PASSPORT_STRATEGY)` without importing this module.
 *
 * Reuses `AuthModule`'s `PasswordService`, `MfaService`, and `AuthTokenStoreService` — the
 * separation between admins and end users is one of identity and tokens, not of crypto.
 */
@Module({
  imports: [
    TypeOrmModule.forFeature([AdminUserEntity, AuditLogEntity]),
    PassportModule,
    JwtModule.registerAsync(jwtConfig()),
    AuthModule,
    forwardRef(() => AdminAccessModule),
  ],
  controllers: [AdminAuthController],
  providers: [AdminAuthService, AdminSessionService, AdminJwtStrategy],
  exports: [AdminAuthService, AdminSessionService],
})
export class AdminAuthModule {}
