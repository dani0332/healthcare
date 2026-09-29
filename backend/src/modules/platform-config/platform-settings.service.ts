import { BadRequestException, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { PlatformSettingEntity } from './entities/platform-setting.entity';
import {
  PLATFORM_SETTING_DEFINITIONS,
  SettingDefinition,
  getSettingDefinition,
  validateSettingValue,
} from './platform-settings.registry';

const CACHE_TTL_KEY = 'platform.settings_cache_ttl_ms';

/**
 * Reads and writes platform settings.
 *
 * ## Caching, and why it is a TTL rather than pure invalidation
 *
 * Settings are read on hot paths, so they are cached in process. A write invalidates the
 * local cache immediately — but the app runs as several instances, and an edit on one does
 * not reach the others. The options were Redis pub/sub or a short TTL; Redis here is
 * optional and **fails open to per-instance memory** (see `AuthTokenStoreService`), so
 * building cross-instance correctness on it would be building on sand.
 *
 * So: explicit invalidation locally, plus a short TTL (`platform.settings_cache_ttl_ms`,
 * 30s by default) as the cross-instance backstop. The practical consequence is that an edit
 * is instant for the admin who made it and takes up to one TTL to reach every instance. That
 * is acceptable for limits and toggles. It would not be acceptable for authorization, which
 * is exactly why admin permissions are resolved per request instead of cached.
 */
@Injectable()
export class PlatformSettingsService implements OnModuleInit {
  private readonly logger = new Logger(PlatformSettingsService.name);
  private cache = new Map<string, unknown>();
  private cacheExpiresAt = 0;

  constructor(
    @InjectRepository(PlatformSettingEntity)
    private readonly settingRepository: Repository<PlatformSettingEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  async onModuleInit() {
    // Warm the cache so the first real request does not pay for it, and so a broken
    // settings table is discovered at boot rather than under traffic.
    await this.refresh().catch((error) => {
      this.logger.warn(`Could not warm the settings cache at startup: ${(error as Error).message}`);
    });
  }

  private cacheTtlMs() {
    const definition = getSettingDefinition(CACHE_TTL_KEY);
    const cached = this.cache.get(CACHE_TTL_KEY);
    const value = typeof cached === 'number' ? cached : Number(definition?.defaultValue ?? 30_000);
    return Number.isFinite(value) && value > 0 ? value : 30_000;
  }

  private async refresh() {
    const rows = await this.settingRepository.find();
    const next = new Map<string, unknown>();

    for (const row of rows) {
      const definition = getSettingDefinition(row.key);
      if (!definition) {
        // A key removed from the registry. Ignored rather than thrown on, so deleting a
        // setting from the code never breaks a running instance.
        continue;
      }

      const validated = validateSettingValue(definition, row.value);
      if (validated.ok) {
        next.set(row.key, validated.value);
      } else {
        this.logger.warn(`Stored value for "${row.key}" is no longer valid (${validated.reason}). Using the default.`);
      }
    }

    this.cache = next;
    this.cacheExpiresAt = Date.now() + this.cacheTtlMs();
  }

  private async ensureFresh() {
    if (Date.now() >= this.cacheExpiresAt) {
      await this.refresh();
    }
  }

  private async read(definition: SettingDefinition) {
    await this.ensureFresh();
    const override = this.cache.get(definition.key);
    return override === undefined ? definition.defaultValue : override;
  }

  private requireDefinition(key: string) {
    const definition = getSettingDefinition(key);
    if (!definition) {
      throw new BadRequestException(`Unknown setting key: ${key}.`);
    }
    return definition;
  }

  /**
   * Typed accessors. Each falls back to the code default rather than throwing, because a
   * misconfigured setting must never take a feature down.
   */
  async getNumber(key: string): Promise<number> {
    const definition = this.requireDefinition(key);
    const value = await this.read(definition);
    return typeof value === 'number' ? value : Number(definition.defaultValue);
  }

  async getBoolean(key: string): Promise<boolean> {
    const definition = this.requireDefinition(key);
    const value = await this.read(definition);
    return typeof value === 'boolean' ? value : Boolean(definition.defaultValue);
  }

  async getString(key: string): Promise<string> {
    const definition = this.requireDefinition(key);
    const value = await this.read(definition);
    return typeof value === 'string' ? value : String(definition.defaultValue);
  }

  /** Every setting with its effective value, for the admin console. */
  async listForAdmin() {
    await this.ensureFresh();

    const rows = await this.settingRepository.find();
    const rowsByKey = new Map(rows.map((row) => [row.key, row]));

    const groups = new Map<string, ReturnType<typeof this.describe>[]>();

    for (const definition of PLATFORM_SETTING_DEFINITIONS) {
      const described = this.describe(definition, rowsByKey.get(definition.key));
      const existing = groups.get(definition.group) ?? [];
      existing.push(described);
      groups.set(definition.group, existing);
    }

    return {
      groups: Array.from(groups.entries()).map(([group, settings]) => ({ group, settings })),
    };
  }

  private describe(definition: SettingDefinition, row?: PlatformSettingEntity) {
    const override = this.cache.get(definition.key);

    return {
      key: definition.key,
      group: definition.group,
      label: definition.label,
      description: definition.description,
      type: definition.type,
      unit: definition.unit ?? null,
      min: definition.min ?? null,
      max: definition.max ?? null,
      clinical: Boolean(definition.clinical),
      restartRequired: Boolean(definition.restartRequired),
      defaultValue: definition.defaultValue,
      value: override === undefined ? definition.defaultValue : override,
      isOverridden: override !== undefined,
      updatedAt: row?.updatedAt?.toISOString() ?? null,
      updatedByEmail: row?.updatedByEmail ?? null,
    };
  }

  /** Definitions marked `clinical`, so the controller can require the stricter permission. */
  isClinical(key: string) {
    return Boolean(getSettingDefinition(key)?.clinical);
  }

  async set(key: string, rawValue: unknown, context: AdminAuditContext) {
    const definition = this.requireDefinition(key);
    const validated = validateSettingValue(definition, rawValue);

    if (!validated.ok) {
      throw new BadRequestException(validated.reason);
    }

    const previous = await this.read(definition);

    await this.settingRepository.save(
      this.settingRepository.create({
        key,
        value: validated.value,
        updatedByAdminId: context.adminUserId,
        updatedByEmail: context.adminEmail,
      }),
    );

    await this.refresh();
    await this.audit(context, 'platform_setting_updated', key, { from: previous, to: validated.value });

    return this.describe(definition, await this.settingRepository.findOne({ where: { key } }) ?? undefined);
  }

  async reset(key: string, context: AdminAuditContext) {
    const definition = this.requireDefinition(key);
    const previous = await this.read(definition);

    await this.settingRepository.delete({ key });
    await this.refresh();
    await this.audit(context, 'platform_setting_reset', key, { from: previous, to: definition.defaultValue });

    return this.describe(definition);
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
          resourceType: 'platform_setting',
          resourceId: null,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata: { key, ...metadata },
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write settings audit entry "${action}": ${(error as Error).message}`);
    }
  }
}
