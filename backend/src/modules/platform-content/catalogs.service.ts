import { BadRequestException, Injectable, Logger, NotFoundException, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AdminAuditContext } from '../admin-auth/admin-auth.types';
import { CAREGIVER_GUIDE_CHECKLIST_CATEGORIES, CAREGIVER_GUIDE_RESOURCES } from '../caregiver-guide/caregiver-guide.content';
import {
  MEDICATION_FREQUENCIES,
  MedicationFrequency,
  setActiveFrequencyCatalog,
} from '../medication-schedule/medication-frequency.catalog';
import { GuideDocumentEntity } from './entities/guide-document.entity';
import { MedicationFrequencyEntity } from './entities/medication-frequency.entity';
import { PreventiveCareRuleEntity } from './entities/preventive-care-rule.entity';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * Reads and edits the catalogs that used to be hardcoded arrays.
 *
 * Every read falls back to the shipped constant when the table is empty, so an environment
 * that has not run the seed still behaves exactly as before. That fallback is what makes
 * these tables safe to add: the catalog is never *only* in the database.
 */
@Injectable()
export class CatalogsService implements OnModuleInit {
  private readonly logger = new Logger(CatalogsService.name);

  constructor(
    @InjectRepository(MedicationFrequencyEntity)
    private readonly frequencyRepository: Repository<MedicationFrequencyEntity>,
    @InjectRepository(PreventiveCareRuleEntity)
    private readonly ruleRepository: Repository<PreventiveCareRuleEntity>,
    @InjectRepository(GuideDocumentEntity)
    private readonly guideRepository: Repository<GuideDocumentEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  async onModuleInit() {
    await this.refreshFrequencyCatalog();
  }

  /**
   * Pushes the stored catalog into the synchronous resolver used by the dose generator.
   * Called at boot and after every admin write.
   */
  private async refreshFrequencyCatalog() {
    try {
      const frequencies = await this.getFrequencies();
      setActiveFrequencyCatalog(frequencies);
    } catch (error) {
      this.logger.error(`Could not load the frequency catalog; keeping the built-in list: ${(error as Error).message}`);
    }
  }

  // --- Medication frequencies --------------------------------------------

  /** Shape-compatible with `MEDICATION_FREQUENCIES`, so callers cannot tell the difference. */
  async getFrequencies(): Promise<readonly MedicationFrequency[]> {
    try {
      const rows = await this.frequencyRepository.find({ where: { isActive: true }, order: { sortOrder: 'ASC' } });

      if (rows.length === 0) {
        return MEDICATION_FREQUENCIES;
      }

      return rows.map((row) => ({
        key: row.key,
        label: row.label,
        times: row.times ?? [],
        intervalUnit: row.intervalUnit,
        intervalCount: row.intervalCount,
        maxScheduleDays: row.maxScheduleDays,
        schedulable: row.schedulable,
        aliases: row.aliases ?? [],
      })) as readonly MedicationFrequency[];
    } catch (error) {
      // A catalog read failing must not take medication scheduling down with it.
      this.logger.error(`Frequency catalog read failed, using the built-in list: ${(error as Error).message}`);
      return MEDICATION_FREQUENCIES;
    }
  }

  async listFrequenciesForAdmin() {
    const rows = await this.frequencyRepository.find({ order: { sortOrder: 'ASC' } });
    return { frequencies: rows, usesFallback: rows.length === 0 };
  }

  async upsertFrequency(key: string, dto: Partial<MedicationFrequencyEntity>, context: AdminAuditContext) {
    const times = dto.times ?? [];
    const invalid = times.filter((time) => !TIME_PATTERN.test(time));

    if (invalid.length > 0) {
      throw new BadRequestException(`Times must be in 24-hour HH:mm format. Invalid: ${invalid.join(', ')}.`);
    }

    if (dto.schedulable !== false && times.length === 0) {
      throw new BadRequestException('A schedulable frequency needs at least one time slot.');
    }

    if (dto.intervalCount !== undefined && dto.intervalCount !== null && dto.intervalCount < 1) {
      throw new BadRequestException('Interval count must be 1 or more.');
    }

    const existing = await this.frequencyRepository.findOne({ where: { key } });
    const entity = existing ?? this.frequencyRepository.create({ key, sortOrder: 999 });

    Object.assign(entity, {
      label: dto.label ?? entity.label,
      times,
      intervalUnit: dto.intervalUnit ?? entity.intervalUnit ?? null,
      intervalCount: dto.intervalCount ?? entity.intervalCount ?? null,
      maxScheduleDays: dto.maxScheduleDays ?? entity.maxScheduleDays ?? null,
      schedulable: dto.schedulable ?? entity.schedulable ?? true,
      aliases: dto.aliases ?? entity.aliases ?? [],
      isActive: dto.isActive ?? entity.isActive ?? true,
    });

    const saved = await this.frequencyRepository.save(entity);
    await this.refreshFrequencyCatalog();
    await this.audit(context, existing ? 'catalog_frequency_updated' : 'catalog_frequency_created', 'medication_frequency', {
      key,
    });

    return saved;
  }

  async deleteFrequency(key: string, context: AdminAuditContext) {
    const existing = await this.frequencyRepository.findOne({ where: { key } });
    if (!existing) {
      throw new NotFoundException('Frequency not found.');
    }

    // Deactivated rather than deleted: medications already reference this key, and removing
    // the row would leave them describing a frequency nothing can explain.
    existing.isActive = false;
    await this.frequencyRepository.save(existing);
    await this.refreshFrequencyCatalog();
    await this.audit(context, 'catalog_frequency_deactivated', 'medication_frequency', { key });

    return { deactivated: true };
  }

  // --- Preventive care rules ---------------------------------------------

  async getActiveRules() {
    try {
      return await this.ruleRepository.find({ where: { isActive: true }, order: { sortOrder: 'ASC' } });
    } catch (error) {
      this.logger.error(`Preventive rule read failed: ${(error as Error).message}`);
      return [];
    }
  }

  async listRulesForAdmin() {
    const rules = await this.ruleRepository.find({ order: { sortOrder: 'ASC' } });
    return { rules, usesFallback: rules.length === 0 };
  }

  async upsertRule(id: string, dto: Partial<PreventiveCareRuleEntity>, context: AdminAuditContext) {
    if (dto.frequencyMonths !== undefined && dto.frequencyMonths < 1) {
      throw new BadRequestException('Frequency must be at least 1 month.');
    }

    if (dto.minAge !== undefined && dto.maxAge !== undefined && dto.maxAge !== null && dto.minAge > dto.maxAge) {
      throw new BadRequestException('Minimum age cannot be greater than maximum age.');
    }

    const existing = await this.ruleRepository.findOne({ where: { id } });
    const entity = existing ?? this.ruleRepository.create({ id, sortOrder: 999 });

    Object.assign(entity, {
      name: dto.name ?? entity.name,
      description: dto.description ?? entity.description,
      source: dto.source ?? entity.source ?? 'CDC',
      frequencyMonths: dto.frequencyMonths ?? entity.frequencyMonths ?? 12,
      minAge: dto.minAge ?? entity.minAge ?? 18,
      maxAge: dto.maxAge === undefined ? (entity.maxAge ?? null) : dto.maxAge,
      sex: dto.sex === undefined ? (entity.sex ?? null) : dto.sex,
      priority: dto.priority ?? entity.priority ?? 'recommended',
      isActive: dto.isActive ?? entity.isActive ?? true,
    });

    const saved = await this.ruleRepository.save(entity);
    await this.audit(context, existing ? 'catalog_rule_updated' : 'catalog_rule_created', 'preventive_care_rule', {
      id,
      minAge: saved.minAge,
      maxAge: saved.maxAge,
      sex: saved.sex,
      frequencyMonths: saved.frequencyMonths,
    });

    return saved;
  }

  // --- Caregiver guide ----------------------------------------------------

  async getGuideDocument(key: 'checklist' | 'resources') {
    try {
      const row = await this.guideRepository.findOne({ where: { key } });
      if (row?.content) {
        return row.content;
      }
    } catch (error) {
      this.logger.error(`Guide document read failed for "${key}": ${(error as Error).message}`);
    }

    return key === 'checklist' ? CAREGIVER_GUIDE_CHECKLIST_CATEGORIES : CAREGIVER_GUIDE_RESOURCES;
  }

  async listGuideForAdmin() {
    const rows = await this.guideRepository.find();
    const byKey = new Map(rows.map((row) => [row.key, row]));

    return {
      documents: (['checklist', 'resources'] as const).map((key) => ({
        key,
        content: byKey.get(key)?.content ?? (key === 'checklist' ? CAREGIVER_GUIDE_CHECKLIST_CATEGORIES : CAREGIVER_GUIDE_RESOURCES),
        usesFallback: !byKey.has(key),
        updatedAt: byKey.get(key)?.updatedAt?.toISOString() ?? null,
        updatedByEmail: byKey.get(key)?.updatedByEmail ?? null,
      })),
    };
  }

  async saveGuideDocument(key: 'checklist' | 'resources', content: unknown, context: AdminAuditContext) {
    if (!Array.isArray(content)) {
      throw new BadRequestException('Guide content must be a list.');
    }

    const existing = await this.guideRepository.findOne({ where: { key } });
    const entity = existing ?? this.guideRepository.create({ key });

    entity.content = content;
    entity.updatedByAdminId = context.adminUserId;
    entity.updatedByEmail = context.adminEmail;

    const saved = await this.guideRepository.save(entity);
    await this.audit(context, 'catalog_guide_updated', 'guide_document', { key, entries: content.length });

    return saved;
  }

  private async audit(context: AdminAuditContext, action: string, resourceType: string, metadata: Record<string, unknown>) {
    try {
      await this.auditLogRepository.save(
        this.auditLogRepository.create({
          userId: null,
          adminUserId: context.adminUserId,
          userEmail: context.adminEmail,
          userName: context.adminFullName ?? context.adminEmail,
          action,
          resourceType,
          resourceId: null,
          profileId: null,
          ipAddress: context.ipAddress,
          userAgent: context.userAgent,
          metadata,
        }),
      );
    } catch (error) {
      this.logger.error(`Failed to write catalog audit entry "${action}": ${(error as Error).message}`);
    }
  }
}
