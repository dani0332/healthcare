import { Body, Controller, Delete, ForbiddenException, Get, Param, Patch, Req, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Request } from 'express';
import { resolveClientIp } from '../../common/request-ip';
import { CurrentAdmin } from '../../common/decorators/current-admin.decorator';
import { RequirePermissions } from '../../common/decorators/roles.decorator';
import { AdminPermissionsGuard } from '../../common/guards/roles.guard';
import { ADMIN_PASSPORT_STRATEGY } from '../admin-auth/admin-auth.constants';
import { AdminAuditContext, AdminSessionUser } from '../admin-auth/admin-auth.types';
import { UpdateFeatureFlagDto, UpdateSettingDto } from './dto/update-setting.dto';
import { FeatureFlagsService } from './feature-flags.service';
import { PlatformSettingsService } from './platform-settings.service';

function auditContext(admin: AdminSessionUser, request: Request): AdminAuditContext {
  return {
    adminUserId: admin.id,
    adminEmail: admin.email,
    adminFullName: admin.fullName,
    ipAddress: resolveClientIp(request),
    userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
  };
}

@ApiTags('admin-config')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard(ADMIN_PASSPORT_STRATEGY), AdminPermissionsGuard)
@Controller('admin/config')
export class PlatformConfigController {
  constructor(
    private readonly settingsService: PlatformSettingsService,
    private readonly featureFlagsService: FeatureFlagsService,
  ) {}

  @Get('settings')
  @RequirePermissions('settings.read')
  listSettings() {
    return this.settingsService.listForAdmin();
  }

  /**
   * Clinical settings need `settings.clinical`, which only Super Admin holds by default.
   * The check is here rather than in the guard because which permission applies depends on
   * the key in the path, and route metadata is static.
   */
  @Patch('settings/:key')
  @RequirePermissions('settings.write')
  async updateSetting(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('key') key: string,
    @Body() dto: UpdateSettingDto,
    @Req() request: Request,
  ) {
    this.assertMayEditClinical(admin, key);
    return this.settingsService.set(key, dto.value, auditContext(admin, request));
  }

  @Delete('settings/:key')
  @RequirePermissions('settings.write')
  async resetSetting(@CurrentAdmin() admin: AdminSessionUser, @Param('key') key: string, @Req() request: Request) {
    this.assertMayEditClinical(admin, key);
    return this.settingsService.reset(key, auditContext(admin, request));
  }

  private assertMayEditClinical(admin: AdminSessionUser, key: string) {
    if (this.settingsService.isClinical(key) && !admin.permissions.includes('settings.clinical')) {
      throw new ForbiddenException(
        'This setting changes clinical thresholds and needs the "Edit clinical thresholds" permission.',
      );
    }
  }

  @Get('feature-flags')
  @RequirePermissions('feature_flags.read')
  listFeatureFlags() {
    return this.featureFlagsService.listForAdmin();
  }

  @Patch('feature-flags/:key')
  @RequirePermissions('feature_flags.write')
  updateFeatureFlag(
    @CurrentAdmin() admin: AdminSessionUser,
    @Param('key') key: string,
    @Body() dto: UpdateFeatureFlagDto,
    @Req() request: Request,
  ) {
    return this.featureFlagsService.setEnabled(key, dto.enabled, auditContext(admin, request));
  }

  @Delete('feature-flags/:key')
  @RequirePermissions('feature_flags.write')
  resetFeatureFlag(@CurrentAdmin() admin: AdminSessionUser, @Param('key') key: string, @Req() request: Request) {
    return this.featureFlagsService.reset(key, auditContext(admin, request));
  }
}
