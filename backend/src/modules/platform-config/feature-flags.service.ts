import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { FeatureFlagEntity } from './entities/feature-flag.entity';
import { FEATURE_FLAG_DEFINITIONS, getFeatureFlagDefinition } from './feature-flags.registry';
import { PlatformSettingsService } from './platform-settings.service';

/**
 * Reads and toggles feature flags. Same caching contract as `PlatformSettingsService`:
 * instant for the admin who flipped it, up to one cache TTL to reach every instance.
 *
 * `isEnabled` never throws. A flag lookup failing closed would take down the feature it
 * guards, which is the opposite of what a kill switch is for — so an unknown key or a
 * database problem falls back to the code default.
 */
@Injectable()
export class FeatureFlagsService implements OnModuleInit {
  private readonly logger = new Logger(FeatureFlagsService.name);
  private cache = new Map<string, boolean>();
  private cacheExpiresAt = 0;

  constructor(
    @InjectRepository(FeatureFlagEntity)
    private readonly flagRepository: Repository<FeatureFlagEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly settingsService: PlatformSettingsService,
  ) {}

  async onModuleInit() {
    await this.refresh().catch((error) => {
      this.logger.warn(`Could not warm the feature flag cache at startup: ${(error as Error).message}`);
    });
  }

  private async refresh() {
    const rows = await this.flagRepository.find();
    const next = new Map<string, boolean>();

    for (const row of rows) {
      if (getFeatureFlagDefinition(row.key)) {
        next.set(row.key, row.enabled);
      }
    }

    this.cache = next;

    const ttl = await this.settingsService.getNumber('platform.settings_cache_ttl_ms').catch(() => 30_000);
    this.cacheExpiresAt = Date.now() + ttl;
  }

  private async ensureFresh() {
    if (Date.now() >= this.cacheExpiresAt) {
      await this.refresh();
    }
  }

  async isEnabled(key: string): Promise<boolean> {
    const definition = getFeatureFlagDefinition(key);
    if (!definition) {
      this.logger.warn(`Unknown feature flag "${key}" checked; treating as disabled.`);
      return false;
    }

    try {
      await this.ensureFresh();
    } catch (error) {
      this.logger.error(`Feature flag refresh failed, using defaults: ${(error as Error).message}`);
      return definition.defaultEnabled;
    }

    const override = this.cache.get(key);
    return override === undefined ? definition.defaultEnabled : override;
  }

  async listForAdmin() {
    await this.ensureFresh();

    const rows = await this.flagRepository.find();
    const rowsByKey = new Map(rows.map((row) => [row.key, row]));

    return {
      flags: FEATURE_FLAG_DEFINITIONS.map((definition) => {
        const row = rowsByKey.get(definition.key);
        const override = this.cache.get(definition.key);

        return {
          key: definition.key,
          group: definition.group,
          label: definition.label,
          description: definition.description,
          impact: definition.impact,
          defaultEnabled: definition.defaultEnabled,
          enabled: override === undefined ? definition.defaultEnabled : override,
          isOverridden: override !== undefined,
          updatedAt: row?.updatedAt?.toISOString() ?? null,
          updatedByEmail: row?.updatedByEmail ?? null,
        };
      }),
    };
  }

  /** Public snapshot for the web app, so the UI can hide what the API would refuse. */
  async publicSnapshot() {
    await this.ensureFresh();

    const flags: Record<string, boolean> = {};
    for (const definition of FEATURE_FLAG_DEFINITIONS) {
      const override = this.cache.get(definition.key);
      flags[definition.key] = override === undefined ? definition.defaultEnabled : override;
    }

    return { flags };
  }

  async setEnabled(key: string, enabled: boolean, context: AdminAuditContext) {
    const definition = getFeatureFlagDefinition(key);
    if (!definition) {
      throw new BadRequestException(`Unknown feature flag: ${key}.`);
    }

    const previous = await this.isEnabled(key);

    await this.flagRepository.save(
      this.flagRepository.create({
        key,
        enabled,
        updatedByAdminId: context.adminUserId,
        updatedByEmail: context.adminEmail,
      }),
    );

    await this.refresh();
    await this.audit(context, 'feature_flag_updated', key, { from: previous, to: enabled });

    return this.listForAdmin();
  }

  async reset(key: string, context: AdminAuditContext) {
    const definition = getFeatureFlagDefinition(key);
    if (!definition) {
      throw new BadRequestException(`Unknown feature flag: ${key}.`);
    }

    const previous = await this.isEnabled(key);
    await this.flagRepository.delete({ key });
    await this.refresh();
    await this.audit(context, 'feature_flag_reset', key, { from: previous, to: definition.defaultEnabled });

    return this.listForAdmin();
  }

  private async audit(context: AdminAuditContext, action: string, key: string, metadata: Record<string, unknown>) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType: 'feature_flag',
          resourceId: null,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { key, ...metadata },
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write feature flag audit entry "${action}": ${(error as Error).message}`);
    }
  }
}
