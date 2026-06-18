import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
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
import { getApplicablePreventiveCareRules } from './preventive-care.rules';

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

function normalizeDateOnly(value: string | undefined | null, field: string) {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  return parsed.toISOString().slice(0, 10);
}

function calcNextDueDate(lastCompletedDate: string | null, intervalMonths: number) {
  if (!lastCompletedDate) {
    return null;
  }

  const next = new Date(`${lastCompletedDate}T12:00:00`);
  next.setMonth(next.getMonth() + intervalMonths);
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
    private readonly profilesService: ProfilesService,
  ) {}

  async listForProfile(ownerId: string, profileId: string, context: PreventiveCareAuditContext) {
    const profile = await this.profilesService.requireOwnedProfileEntity(ownerId, profileId);
    await this.seedForProfileIfNeeded(profile.id, profile.dateOfBirth, profileSex(profile.gender));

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
    await this.profilesService.requireOwnedProfileEntity(ownerId, dto.profileId);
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
    const hydrated = await this.requireOwnedPreventiveCare(ownerId, saved.id);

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
    const item = await this.requireOwnedPreventiveCare(ownerId, id);

    if (dto.profileId && dto.profileId !== item.profileId) {
      await this.profilesService.requireOwnedProfileEntity(ownerId, dto.profileId);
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
    const hydrated = await this.requireOwnedPreventiveCare(ownerId, saved.id);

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
    const item = await this.requireOwnedPreventiveCare(ownerId, id);
    item.lastCompletedDate = normalizeDateOnly(dto.completedDate, 'completedDate');
    item.nextDueDate = calcNextDueDate(item.lastCompletedDate, item.recommendedIntervalMonths);
    item.snoozedUntil = null;

    const saved = await this.preventiveCareRepository.save(item);
    const hydrated = await this.requireOwnedPreventiveCare(ownerId, saved.id);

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
    const item = await this.requireOwnedPreventiveCare(ownerId, id);
    item.snoozedUntil = normalizeDateOnly(dto.snoozedUntil, 'snoozedUntil');

    const saved = await this.preventiveCareRepository.save(item);
    const hydrated = await this.requireOwnedPreventiveCare(ownerId, saved.id);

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
    const item = await this.requireOwnedPreventiveCare(ownerId, id);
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

  private async seedForProfileIfNeeded(profileId: string, dateOfBirth: string | null, gender: CareProfileGender.MALE | CareProfileGender.FEMALE | null) {
    const existing = await this.preventiveCareRepository.find({
      where: {
        profileId,
        isActive: true,
      },
      order: {
        careType: 'ASC',
      },
    });

    const seededRecords = existing.filter((item) => item.isSeeded);
    if (seededRecords.length > 0) {
      return;
    }

    const birthDate = dateOfBirth ? new Date(`${dateOfBirth}T12:00:00`) : null;
    const age = birthDate
      ? Math.floor((Date.now() - birthDate.getTime()) / (365.25 * 24 * 60 * 60 * 1000))
      : 40;
    const rules = getApplicablePreventiveCareRules(age, gender);
    const existingTypes = new Set(existing.map((item) => item.careType.toLowerCase()));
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

  private async requireOwnedPreventiveCare(ownerId: string, id: string) {
    const item = await this.preventiveCareRepository.findOne({
      where: {
        id,
        isActive: true,
        profile: {
          ownerId,
        },
      },
      relations: {
        profile: true,
      },
    });

    if (!item) {
      throw new NotFoundException('Preventive care item not found.');
    }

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
