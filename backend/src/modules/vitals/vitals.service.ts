import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository, SelectQueryBuilder } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { BloodSugarContext, BloodSugarUnit, VitalType } from '../shared/enums/domain.enums';
import { ProfilesService } from '../profiles/profiles.service';
import { CreateVitalDto } from './dto/create-vital.dto';
import { ListVitalsQueryDto } from './dto/list-vitals-query.dto';
import { UpdateVitalDto } from './dto/update-vital.dto';
import { VitalTrendQueryDto } from './dto/vital-trend-query.dto';
import { VitalEntity } from './entities/vital.entity';
import { mapVitalEntity } from './vitals.mapper';

type VitalAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function parseIsoDate(value: string, field: string) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException(`${field} is invalid.`);
  }

  if (parsed.getTime() > Date.now() + 5 * 60 * 1000) {
    throw new BadRequestException(`${field} cannot be in the future.`);
  }

  return parsed;
}

function normalizeUnit(value: string | undefined, fallback: string) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : fallback;
}

function parseGenericNumber(value: string | undefined | null) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function primaryMetric(vital: VitalEntity) {
  switch (vital.vitalType) {
    case VitalType.BLOOD_PRESSURE:
      return vital.systolic ?? null;
    case VitalType.BLOOD_SUGAR:
      if (vital.bloodSugarValue == null) return null;
      return vital.bloodSugarUnit === BloodSugarUnit.MMOL_L
        ? Number(vital.bloodSugarValue) * 18
        : Number(vital.bloodSugarValue);
    case VitalType.WEIGHT:
      if (vital.weightValue == null) return null;
      return vital.weightUnit?.trim().toLowerCase() === 'kg'
        ? Number(vital.weightValue) * 2.2046226218
        : Number(vital.weightValue);
    case VitalType.TEMPERATURE:
      if (vital.temperatureValue == null) return null;
      return vital.temperatureUnit?.trim().toUpperCase() === 'C'
        ? Number(vital.temperatureValue) * (9 / 5) + 32
        : Number(vital.temperatureValue);
    case VitalType.OXYGEN:
      return vital.oxygenSaturation ?? null;
    case VitalType.HEART_RATE:
      return vital.heartRate ?? null;
    default:
      return null;
  }
}

function computeTrendDirection(values: number[]) {
  if (values.length < 4) {
    return null;
  }

  const midpoint = Math.floor(values.length / 2);
  const previous = values.slice(0, midpoint);
  const recent = values.slice(midpoint);
  if (previous.length === 0 || recent.length === 0) {
    return null;
  }

  const previousAverage = previous.reduce((sum, value) => sum + value, 0) / previous.length;
  const recentAverage = recent.reduce((sum, value) => sum + value, 0) / recent.length;
  const difference = recentAverage - previousAverage;

  if (Math.abs(difference) < 2) {
    return 'steady';
  }

  return difference > 0 ? 'rising' : 'falling';
}

function applyFlaggedFilter(builder: SelectQueryBuilder<VitalEntity>, type: VitalType) {
  const notExpected = `LOWER(COALESCE("vital"."notes", '')) NOT LIKE '[expected]%'`;

  switch (type) {
    case VitalType.BLOOD_PRESSURE:
      return builder.andWhere(`
        (
          "vital"."systolic" > 180
          OR "vital"."diastolic" > 120
          OR (("vital"."systolic" >= 120 OR "vital"."diastolic" >= 80) AND ${notExpected})
        )
      `);
    case VitalType.BLOOD_SUGAR:
      return builder.andWhere(`
        (
          CASE
            WHEN "vital"."blood_sugar_unit" = :mmolUnit THEN "vital"."blood_sugar_value" * 18
            ELSE "vital"."blood_sugar_value"
          END < 70
          OR (
            "vital"."blood_sugar_context" = :fastingContext
            AND CASE
              WHEN "vital"."blood_sugar_unit" = :mmolUnit THEN "vital"."blood_sugar_value" * 18
              ELSE "vital"."blood_sugar_value"
            END >= 100
          )
          OR (
            ("vital"."blood_sugar_context" IS NULL OR "vital"."blood_sugar_context" <> :fastingContext)
            AND CASE
              WHEN "vital"."blood_sugar_unit" = :mmolUnit THEN "vital"."blood_sugar_value" * 18
              ELSE "vital"."blood_sugar_value"
            END >= 140
          )
        )
        AND ${notExpected}
      `, { mmolUnit: BloodSugarUnit.MMOL_L, fastingContext: BloodSugarContext.FASTING });
    case VitalType.OXYGEN:
      return builder.andWhere('"vital"."oxygen_saturation" < 95');
    case VitalType.TEMPERATURE:
      return builder.andWhere(`
        (
          CASE
            WHEN UPPER("vital"."temperature_unit") = 'C' THEN "vital"."temperature_value" * (9.0 / 5.0) + 32
            ELSE "vital"."temperature_value"
          END < 95
          OR
          CASE
            WHEN UPPER("vital"."temperature_unit") = 'C' THEN "vital"."temperature_value" * (9.0 / 5.0) + 32
            ELSE "vital"."temperature_value"
          END >= 100.4
        )
      `);
    case VitalType.HEART_RATE:
      return builder.andWhere('("vital"."heart_rate" < 60 OR "vital"."heart_rate" > 100)');
    case VitalType.WEIGHT:
    default:
      return null;
  }
}

function normalizeLegacyVitalPayload(dto: CreateVitalDto | UpdateVitalDto) {
  const genericNumber = parseGenericNumber(dto.genericValue);
  if (genericNumber == null) {
    return dto;
  }

  if (dto.vitalType === VitalType.WEIGHT && dto.weightValue == null) {
    dto.weightValue = genericNumber;
  }

  if (dto.vitalType === VitalType.TEMPERATURE && dto.temperatureValue == null) {
    dto.temperatureValue = genericNumber;
  }

  if (dto.vitalType === VitalType.OXYGEN && dto.oxygenSaturation == null) {
    dto.oxygenSaturation = Math.round(genericNumber);
  }

  return dto;
}

@Injectable()
export class VitalsService {
  constructor(
    @InjectRepository(VitalEntity)
    private readonly vitalRepository: Repository<VitalEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
  ) {}

  async listVitals(ownerId: string, query: ListVitalsQueryDto, context: VitalAuditContext) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const offset = (page - 1) * limit;
    const accessibleProfile = query.profileId
      ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'vitals.view')
      : null;

    const builder = this.vitalRepository
      .createQueryBuilder('vital')
      .leftJoinAndSelect('vital.profile', 'profile')
      .where(
        accessibleProfile ? 'vital.profileId = :profileId' : 'profile.ownerId = :ownerId',
        accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId },
      )
      .andWhere('vital.deletedAt IS NULL');

    if (query.type) {
      builder.andWhere('vital.vitalType = :type', { type: query.type });
    }

    if (query.from) {
      builder.andWhere('vital.measuredAt >= :from', { from: query.from });
    }

    if (query.to) {
      builder.andWhere('vital.measuredAt <= :to', { to: query.to });
    }

    const flaggedBuilder = query.type ? applyFlaggedFilter(builder.clone(), query.type) : null;
    const [records, total, flaggedCount] = await Promise.all([
      builder.clone().orderBy('vital.measuredAt', 'DESC').skip(offset).take(limit).getMany(),
      builder.clone().getCount(),
      flaggedBuilder?.getCount() ?? Promise.resolve(null),
    ]);

    await this.logAudit(context, {
      action: 'list_vitals',
      resourceType: 'vital',
      profileId: query.profileId ?? null,
      metadata: {
        total,
        page,
        limit,
        type: query.type ?? 'all',
      },
    });

    return {
      items: records.map((record) => mapVitalEntity(record)),
      total,
      page,
      limit,
      hasMore: offset + records.length < total,
      summary: {
        flaggedCount,
      },
    };
  }

  async getVital(ownerId: string, vitalId: string, context: VitalAuditContext) {
    const record = await this.requireAccessibleVital(ownerId, vitalId);

    await this.logAudit(context, {
      action: 'view_vital',
      resourceType: 'vital',
      resourceId: record.id,
      profileId: record.profileId,
    });

    return mapVitalEntity(record);
  }

  async createVital(ownerId: string, dto: CreateVitalDto, context: VitalAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'vitals.add');
    normalizeLegacyVitalPayload(dto);

    const vital = this.vitalRepository.create({
      profileId: dto.profileId,
      measuredAt: parseIsoDate(dto.measuredAt, 'measuredAt'),
      notes: normalizeText(dto.notes),
      loggedById: context.userId,
      loggedByName: context.userFullName ?? context.userEmail,
    });

    this.applyVitalPayload(vital, dto.vitalType, dto);

    const saved = await this.vitalRepository.save(vital);
    const hydrated = await this.requireAccessibleVital(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'create_vital',
      resourceType: 'vital',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        type: hydrated.vitalType,
      },
    });

    return mapVitalEntity(hydrated);
  }

  async updateVital(ownerId: string, vitalId: string, dto: UpdateVitalDto, context: VitalAuditContext) {
    const vital = await this.requireWritableVital(ownerId, vitalId);
    normalizeLegacyVitalPayload(dto);

    if (dto.profileId && dto.profileId !== vital.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'vitals.edit');
      vital.profileId = dto.profileId;
    }

    if (dto.measuredAt) {
      vital.measuredAt = parseIsoDate(dto.measuredAt, 'measuredAt');
    }

    if (dto.notes !== undefined) {
      vital.notes = normalizeText(dto.notes);
    }

    const nextType = dto.vitalType ?? vital.vitalType;
    this.applyVitalPayload(vital, nextType, this.buildResolvedPayload(vital, dto, nextType));
    vital.loggedById = context.userId;
    vital.loggedByName = context.userFullName ?? context.userEmail;

    const saved = await this.vitalRepository.save(vital);
    const hydrated = await this.requireAccessibleVital(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'update_vital',
      resourceType: 'vital',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        type: hydrated.vitalType,
      },
    });

    return mapVitalEntity(hydrated);
  }

  private buildResolvedPayload(vital: VitalEntity, dto: UpdateVitalDto, type: VitalType): CreateVitalDto {
    return {
      profileId: dto.profileId ?? vital.profileId,
      vitalType: type,
      measuredAt: dto.measuredAt ?? vital.measuredAt.toISOString(),
      systolic: dto.systolic ?? vital.systolic ?? undefined,
      diastolic: dto.diastolic ?? vital.diastolic ?? undefined,
      heartRate: dto.heartRate ?? vital.heartRate ?? undefined,
      bloodSugarValue: dto.bloodSugarValue ?? (vital.bloodSugarValue != null ? Number(vital.bloodSugarValue) : undefined),
      bloodSugarUnit: dto.bloodSugarUnit ?? vital.bloodSugarUnit ?? undefined,
      bloodSugarContext: dto.bloodSugarContext ?? vital.bloodSugarContext ?? undefined,
      weightValue: dto.weightValue ?? (vital.weightValue != null ? Number(vital.weightValue) : undefined),
      weightUnit: dto.weightUnit ?? vital.weightUnit ?? undefined,
      temperatureValue: dto.temperatureValue ?? (vital.temperatureValue != null ? Number(vital.temperatureValue) : undefined),
      temperatureUnit: dto.temperatureUnit ?? vital.temperatureUnit ?? undefined,
      oxygenSaturation: dto.oxygenSaturation ?? vital.oxygenSaturation ?? undefined,
      genericValue: dto.genericValue,
      notes: dto.notes ?? vital.notes ?? undefined,
    };
  }

  async deleteVital(ownerId: string, vitalId: string, context: VitalAuditContext) {
    const vital = await this.requireWritableVital(ownerId, vitalId, 'vitals.delete');
    await this.vitalRepository.softDelete(vital.id);

    await this.logAudit(context, {
      action: 'delete_vital',
      resourceType: 'vital',
      resourceId: vital.id,
      profileId: vital.profileId,
      metadata: {
        type: vital.vitalType,
      },
    });

    return { message: 'Vital reading deleted successfully.' };
  }

  async getVitalTrends(ownerId: string, query: VitalTrendQueryDto, context: VitalAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'vitals.view');

    const builder = this.vitalRepository
      .createQueryBuilder('vital')
      .leftJoin('vital.profile', 'profile')
      .where('vital.profileId = :profileId', { profileId: query.profileId })
      .andWhere('vital.vitalType = :type', { type: query.type })
      .andWhere('vital.deletedAt IS NULL');

    if (query.from) {
      builder.andWhere('vital.measuredAt >= :from', { from: query.from });
    }

    if (query.to) {
      builder.andWhere('vital.measuredAt <= :to', { to: query.to });
    }

    const total = await builder.clone().getCount();
    const records = await builder.orderBy('vital.measuredAt', 'DESC').take(30).getMany();
    records.reverse();
    const mapped = records.map((record) => mapVitalEntity(record));
    const values = records
      .map((record) => primaryMetric(record))
      .filter((value): value is number => value != null && Number.isFinite(value));

    await this.logAudit(context, {
      action: 'view_vital_trends',
      resourceType: 'vital',
      profileId: query.profileId,
      metadata: {
        type: query.type,
        count: total,
      },
    });

    return {
      type: query.type,
      points: mapped,
      summary: {
        count: mapped.length,
        trendDirection: computeTrendDirection(values),
        latestReading: mapped.length > 0 ? mapped[mapped.length - 1] : null,
      },
    };
  }

  private applyVitalPayload(vital: VitalEntity, type: VitalType, dto: CreateVitalDto | UpdateVitalDto) {
    vital.vitalType = type;
    vital.systolic = null;
    vital.diastolic = null;
    vital.heartRate = null;
    vital.bloodSugarValue = null;
    vital.bloodSugarUnit = null;
    vital.bloodSugarContext = null;
    vital.weightValue = null;
    vital.weightUnit = null;
    vital.temperatureValue = null;
    vital.temperatureUnit = null;
    vital.oxygenSaturation = null;

    switch (type) {
      case VitalType.BLOOD_PRESSURE:
        if (dto.systolic == null || dto.diastolic == null) {
          throw new BadRequestException('Blood pressure requires systolic and diastolic values.');
        }
        vital.systolic = dto.systolic;
        vital.diastolic = dto.diastolic;
        vital.heartRate = dto.heartRate ?? null;
        return;
      case VitalType.BLOOD_SUGAR:
        if (dto.bloodSugarValue == null) {
          throw new BadRequestException('Blood sugar requires a numeric value.');
        }
        vital.bloodSugarValue = dto.bloodSugarValue.toFixed(2);
        vital.bloodSugarUnit = dto.bloodSugarUnit ?? BloodSugarUnit.MG_DL;
        vital.bloodSugarContext = dto.bloodSugarContext ?? BloodSugarContext.RANDOM;
        return;
      case VitalType.WEIGHT:
        if (dto.weightValue == null) {
          throw new BadRequestException('Weight requires a numeric value.');
        }
        vital.weightValue = dto.weightValue.toFixed(2);
        vital.weightUnit = normalizeUnit(dto.weightUnit, 'lbs').toLowerCase();
        return;
      case VitalType.TEMPERATURE:
        if (dto.temperatureValue == null) {
          throw new BadRequestException('Temperature requires a numeric value.');
        }
        vital.temperatureValue = dto.temperatureValue.toFixed(2);
        vital.temperatureUnit = normalizeUnit(dto.temperatureUnit, 'F').toUpperCase();
        return;
      case VitalType.OXYGEN:
        if (dto.oxygenSaturation == null) {
          throw new BadRequestException('Oxygen saturation requires a percentage value.');
        }
        vital.oxygenSaturation = dto.oxygenSaturation;
        return;
      case VitalType.HEART_RATE:
        if (dto.heartRate == null) {
          throw new BadRequestException('Heart rate requires a BPM value.');
        }
        vital.heartRate = dto.heartRate;
        return;
      default:
        throw new BadRequestException('This vital type is not supported yet.');
    }
  }

  private async requireAccessibleVital(ownerId: string, vitalId: string) {
    const vital = await this.vitalRepository.findOne({
      where: {
        id: vitalId,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
      },
    });

    if (!vital) {
      throw new NotFoundException('Vital reading not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, vital.profileId, 'vitals.view');
    return vital;
  }

  private async requireWritableVital(ownerId: string, vitalId: string, permission = 'vitals.edit') {
    const vital = await this.requireAccessibleVital(ownerId, vitalId);
    await this.profilesService.requireProfilePermission(ownerId, vital.profileId, permission);
    return vital;
  }

  private async logAudit(
    context: VitalAuditContext,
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
