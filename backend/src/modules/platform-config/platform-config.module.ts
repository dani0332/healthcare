import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { FeatureFlagEntity } from './entities/feature-flag.entity';
import { PlatformSettingEntity } from './entities/platform-setting.entity';
import { FeatureFlagsPublicController } from './feature-flags.public.controller';
import { FeatureFlagsService } from './feature-flags.service';
import { PlatformConfigController } from './platform-config.controller';
import { PlatformSettingsService } from './platform-settings.service';

/**
 * A leaf module by design: repositories only, no feature-module imports. Nearly every other
 * module reads settings or flags, so anything this imported would become a dependency of the
 * whole application.
 *
 * The admin controller references `AuthGuard(ADMIN_PASSPORT_STRATEGY)` and
 * `AdminPermissionsGuard` as plain file imports — the strategy is registered globally by
 * `AdminAuthModule`, and the guard needs only `Reflector`, so neither creates a module edge.
 */
@Module({
  imports: [TypeOrmModule.forFeature([PlatformSettingEntity, FeatureFlagEntity, AuditLogEntity])],
  controllers: [PlatformConfigController, FeatureFlagsPublicController],
  providers: [PlatformSettingsService, FeatureFlagsService],
  exports: [PlatformSettingsService, FeatureFlagsService],
})
export class PlatformConfigModule {}
