import { BadRequestException, forwardRef, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareProfileGender } from '../shared/enums/domain.enums';
import { ProfilesService } from '../profiles/profiles.service';
import { CreatePreventiveCareDto } from './dto/create-preventive-care.dto';
import { ListPreventiveCareAlertsQueryDto } from './dto/list-preventive-care-alerts-query.dto';
import { MarkPreventiveCareDoneDto } from './dto/mark-preventive-care-done.dto';
import { SnoozePreventiveCareDto } from './dto/snooze-preventive-care.dto';
import { UpdatePreventiveCareDto } from './dto/update-preventive-care.dto';
import { PreventiveCareEntity } from './entities/preventive-care.entity';
import { mapPreventiveCareEntity } from './preventive-care.mapper';
import { PREVENTIVE_CARE_RULES, getApplicablePreventiveCareRules } from './preventive-care.rules';

type PreventiveCareAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

function normalizeOptionalText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function normalizeDateOnly(
  value: string | undefined | null,
  field: string,
  options: { allowFuture?: boolean; requireFuture?: boolean } = {},
) {
  if (!value) {
    return null;
  }

  const normalized = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  const parsed = new Date(`${normalized}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== normalized) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  const today = new Date().toISOString().slice(0, 10);
  if (!options.allowFuture && normalized > today) {
    throw new BadRequestException(`${field} cannot be in the future.`);
  }
  if (options.requireFuture && normalized <= today) {
    throw new BadRequestException(`${field} must be a future date.`);
  }

  return normalized;
}

function calcNextDueDate(lastCompletedDate: string | null, intervalMonths: number) {
  if (!lastCompletedDate) {
    return null;
  }

  const [year, month, day] = lastCompletedDate.split('-').map(Number);
  const targetMonthIndex = month - 1 + intervalMonths;
  const targetYear = year + Math.floor(targetMonthIndex / 12);
  const targetMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const next = new Date(Date.UTC(targetYear, targetMonth, Math.min(day, lastDayOfTargetMonth)));
  return next.toISOString().slice(0, 10);
}

function getPreventiveCareStatus(nextDueDate: string | null, snoozedUntil: string | null, windowDays: number) {
  if (!nextDueDate) {
    return 'unknown' as const;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const snooze = snoozedUntil ? new Date(`${snoozedUntil}T12:00:00`) : null;
  if (snooze && snooze >= today) {
    return 'up-to-date' as const;
  }

  const due = new Date(`${nextDueDate}T12:00:00`);
  const diffDays = Math.floor((due.getTime() - today.getTime()) / 86400000);
  if (diffDays < 0) {
    return 'overdue' as const;
  }

  if (diffDays <= windowDays) {
    return 'due-soon' as const;
  }

  return 'up-to-date' as const;
}

function profileSex(gender: CareProfileGender | null | undefined) {
  if (gender === CareProfileGender.MALE || gender === CareProfileGender.FEMALE) {
    return gender;
  }

  return null;
}

@Injectable()
export class PreventiveCareService {
  constructor(
    @InjectRepository(PreventiveCareEntity)
    private readonly preventiveCareRepository: Repository<PreventiveCareEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    @Inject(forwardRef(() => ProfilesService))
    private readonly profilesService: ProfilesService,
  ) {}

  async listForProfile(ownerId: string, profileId: string, context: PreventiveCareAuditContext) {
    const profile = await this.profilesService.requireProfilePermission(ownerId, profileId, 'preventive_care.view');
    const access = await this.profilesService.getProfileAccess(ownerId, profileId);
    if (access.canEdit) {
      await this.seedForProfile(profile.id, profile.dateOfBirth, profile.gender);
    }

    const items = await this.preventiveCareRepository.find({
      where: {
        profileId: profile.id,
        isActive: true,
      },
      relations: {
        profile: true,
      },
      order: {
        careType: 'ASC',
      },
    });

    await this.logAudit(context, {
      action: 'view_preventive_care',
      resourceType: 'preventive_care',
      profileId: profile.id,
      metadata: { count: items.length },
    });

    return items.map((item) => mapPreventiveCareEntity(item));
  }

  async listAlerts(ownerId: string, profileId: string, query: ListPreventiveCareAlertsQueryDto, context: PreventiveCareAuditContext) {
    const items = await this.listForProfile(ownerId, profileId, context);
    const windowDays = query.windowDays ?? 60;

    return items.filter((item) => {
      const status = getPreventiveCareStatus(item.nextDueDate, item.snoozedUntil, windowDays);
      return status === 'overdue' || status === 'due-soon' || item.nextDueDate === null;
    });
  }

  async createPreventiveCare(ownerId: string, dto: CreatePreventiveCareDto, context: PreventiveCareAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'preventive_care.add');
    await this.assertNoActiveDuplicate(dto.profileId, dto.careType);

    const lastCompletedDate = normalizeDateOnly(dto.lastCompletedDate, 'lastCompletedDate');
    const item = this.preventiveCareRepository.create({
      profileId: dto.profileId,
      careType: dto.careType.trim(),
      lastCompletedDate,
      recommendedIntervalMonths: dto.recommendedIntervalMonths,
      nextDueDate: calcNextDueDate(lastCompletedDate, dto.recommendedIntervalMonths),
      providerName: normalizeOptionalText(dto.providerName),
      providerPhone: normalizeOptionalText(dto.providerPhone),
      providerAddress: normalizeOptionalText(dto.providerAddress),
      notes: normalizeOptionalText(dto.notes),
      isActive: true,
      isSeeded: false,
    });

    const saved = await this.preventiveCareRepository.save(item);
    const hydrated = await this.requireAccessiblePreventiveCare(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'create_preventive_care',
      resourceType: 'preventive_care',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        careType: hydrated.careType,
      },
    });

    return mapPreventiveCareEntity(hydrated);
  }

  async updatePreventiveCare(ownerId: string, id: string, dto: UpdatePreventiveCareDto, context: PreventiveCareAuditContext) {
    const item = await this.requireWritablePreventiveCare(ownerId, id);

    if (dto.profileId && dto.profileId !== item.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'preventive_care.edit');
      item.profileId = dto.profileId;
    }

    if (dto.careType !== undefined) {
      const nextCareType = dto.careType.trim();
      if (!nextCareType) {
        throw new BadRequestException('Please enter a screening name.');
      }
      await this.assertNoActiveDuplicate(item.profileId, nextCareType, item.id);
      item.careType = nextCareType;
    }

    if (dto.recommendedIntervalMonths !== undefined) {
      item.recommendedIntervalMonths = dto.recommendedIntervalMonths;
    }

    if (dto.lastCompletedDate !== undefined) {
      item.lastCompletedDate = normalizeDateOnly(dto.lastCompletedDate, 'lastCompletedDate');
    }

    if (dto.providerName !== undefined) {
      item.providerName = normalizeOptionalText(dto.providerName);
    }

    if (dto.providerPhone !== undefined) {
      item.providerPhone = normalizeOptionalText(dto.providerPhone);
    }

    if (dto.providerAddress !== undefined) {
      item.providerAddress = normalizeOptionalText(dto.providerAddress);
    }

    if (dto.notes !== undefined) {
      item.notes = normalizeOptionalText(dto.notes);
    }

    item.nextDueDate = calcNextDueDate(item.lastCompletedDate, item.recommendedIntervalMonths);
    const saved = await this.preventiveCareRepository.save(item);
    const hydrated = await this.requireAccessiblePreventiveCare(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'update_preventive_care',
      resourceType: 'preventive_care',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        careType: hydrated.careType,
      },
    });

    return mapPreventiveCareEntity(hydrated);
  }

  async markDone(ownerId: string, id: string, dto: MarkPreventiveCareDoneDto, context: PreventiveCareAuditContext) {
    const item = await this.requireWritablePreventiveCare(ownerId, id);
    item.lastCompletedDate = normalizeDateOnly(dto.completedDate, 'completedDate');
    item.nextDueDate = calcNextDueDate(item.lastCompletedDate, item.recommendedIntervalMonths);
    item.snoozedUntil = null;

    const saved = await this.preventiveCareRepository.save(item);
    const hydrated = await this.requireAccessiblePreventiveCare(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'complete_preventive_care',
      resourceType: 'preventive_care',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        careType: hydrated.careType,
        completedDate: hydrated.lastCompletedDate,
      },
    });

    return mapPreventiveCareEntity(hydrated);
  }

  async snooze(ownerId: string, id: string, dto: SnoozePreventiveCareDto, context: PreventiveCareAuditContext) {
    const item = await this.requireWritablePreventiveCare(ownerId, id);
    item.snoozedUntil = normalizeDateOnly(dto.snoozedUntil, 'snoozedUntil', { allowFuture: true, requireFuture: true });

    const saved = await this.preventiveCareRepository.save(item);
    const hydrated = await this.requireAccessiblePreventiveCare(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'snooze_preventive_care',
      resourceType: 'preventive_care',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        careType: hydrated.careType,
        snoozedUntil: hydrated.snoozedUntil,
      },
    });

    return mapPreventiveCareEntity(hydrated);
  }

  async deletePreventiveCare(ownerId: string, id: string, context: PreventiveCareAuditContext) {
    const item = await this.requireWritablePreventiveCare(ownerId, id, 'preventive_care.delete');
    item.isActive = false;

    await this.preventiveCareRepository.save(item);

    await this.logAudit(context, {
      action: 'delete_preventive_care',
      resourceType: 'preventive_care',
      resourceId: item.id,
      profileId: item.profileId,
      metadata: {
        careType: item.careType,
      },
    });

    return { message: 'Preventive care item removed successfully.' };
  }

  async seedForProfile(profileId: string, dateOfBirth: string | null, gender: CareProfileGender | null) {
    const existing = await this.preventiveCareRepository.find({
      where: {
        profileId,
        isActive: true,
      },
      order: {
        careType: 'ASC',
      },
    });

    const birthDate = dateOfBirth ? new Date(`${dateOfBirth}T12:00:00`) : null;
    const today = new Date();
    const age = birthDate
      ? today.getFullYear() - birthDate.getFullYear() - (
          today.getMonth() < birthDate.getMonth()
          || (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())
            ? 1
            : 0
        )
      : 40;
    const rules = getApplicablePreventiveCareRules(Math.max(0, age), profileSex(gender));
    const ruleTypes = new Set(PREVENTIVE_CARE_RULES.map((rule) => rule.name.toLowerCase()));
    const applicableTypes = new Set(rules.map((rule) => rule.name.toLowerCase()));
    const ineligibleSeeded = existing.filter((item) => {
      const normalizedType = item.careType.toLowerCase();
      return item.isSeeded && ruleTypes.has(normalizedType) && !applicableTypes.has(normalizedType);
    });

    if (ineligibleSeeded.length > 0) {
      ineligibleSeeded.forEach((item) => {
        item.isActive = false;
      });
      await this.preventiveCareRepository.save(ineligibleSeeded);
    }

    const activeExisting = existing.filter((item) => !ineligibleSeeded.some((ineligible) => ineligible.id === item.id));
    const existingTypes = new Set(activeExisting.map((item) => item.careType.toLowerCase()));
    const rows = rules
      .filter((rule) => !existingTypes.has(rule.name.toLowerCase()))
      .map((rule) =>
        this.preventiveCareRepository.create({
          profileId,
          careType: rule.name,
          recommendedIntervalMonths: rule.frequencyMonths === 0 ? 999 : rule.frequencyMonths,
          lastCompletedDate: null,
          nextDueDate: null,
          providerName: null,
          providerPhone: null,
          providerAddress: null,
          snoozedUntil: null,
          notes: null,
          isActive: true,
          isSeeded: true,
        }),
      );

    if (rows.length > 0) {
      await this.preventiveCareRepository.save(rows);
    }
  }

  private async assertNoActiveDuplicate(profileId: string, careType: string, excludeId?: string) {
    const normalized = careType.trim().toLowerCase();
    const existing = await this.preventiveCareRepository.find({
      where: {
        profileId,
        isActive: true,
      },
    });

    const duplicate = existing.find((item) => item.id !== excludeId && item.careType.trim().toLowerCase() === normalized);
    if (duplicate) {
      throw new BadRequestException('This screening already exists for the selected profile.');
    }
  }

  private async requireAccessiblePreventiveCare(ownerId: string, id: string) {
    const item = await this.preventiveCareRepository.findOne({
      where: {
        id,
        isActive: true,
      },
      relations: {
        profile: true,
      },
    });

    if (!item) {
      throw new NotFoundException('Preventive care item not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, item.profileId, 'preventive_care.view');
    return item;
  }

  private async requireWritablePreventiveCare(ownerId: string, id: string, permission = 'preventive_care.edit') {
    const item = await this.requireAccessiblePreventiveCare(ownerId, id);
    await this.profilesService.requireProfilePermission(ownerId, item.profileId, permission);
    return item;
  }

  private async logAudit(
    context: PreventiveCareAuditContext,
    payload: {
      action: string;
      resourceType: string;
      resourceId?: string | null;
      profileId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userFullName ?? context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        profileId: payload.profileId ?? null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
