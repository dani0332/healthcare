import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { ListCheckinsQueryDto } from './dto/list-checkins-query.dto';
import { UpsertCheckinDto } from './dto/upsert-checkin.dto';
import { DailyCheckinEntity } from './entities/daily-checkin.entity';
import { mapDailyCheckinEntity } from './checkins.mapper';

type CheckinAuditContext = {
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

function normalizeDateOnly(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    throw new BadRequestException('checkinDate is invalid.');
  }

  const [, year, month, day] = match;
  const parsed = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  const normalized = parsed.toISOString().slice(0, 10);

  if (normalized !== value) {
    throw new BadRequestException('checkinDate is invalid.');
  }

  return normalized;
}

@Injectable()
export class CheckinsService {
  constructor(
    @InjectRepository(DailyCheckinEntity)
    private readonly checkinRepository: Repository<DailyCheckinEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
  ) {}

  async listCheckins(ownerId: string, query: ListCheckinsQueryDto, context: CheckinAuditContext) {
    const accessibleProfile = query.profileId
      ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'checkins.view')
      : null;

    const builder = this.checkinRepository
      .createQueryBuilder('checkin')
      .leftJoinAndSelect('checkin.profile', 'profile')
      .where(
        accessibleProfile ? 'checkin.profileId = :profileId' : 'profile.ownerId = :ownerId',
        accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId },
      );

    if (query.from) {
      builder.andWhere('checkin.checkinDate >= :from', { from: query.from.slice(0, 10) });
    }

    if (query.to) {
      builder.andWhere('checkin.checkinDate <= :to', { to: query.to.slice(0, 10) });
    }

    const checkins = await builder
      .orderBy('checkin.checkinDate', 'DESC')
      .addOrderBy('checkin.id', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'view_checkin',
      resourceType: 'checkin',
      profileId: query.profileId ?? null,
      metadata: {
        count: checkins.length,
        from: query.from ?? null,
        to: query.to ?? null,
      },
    });

    return checkins.map((checkin) => mapDailyCheckinEntity(checkin));
  }

  async upsertCheckin(ownerId: string, dto: UpsertCheckinDto, context: CheckinAuditContext) {
    const normalizedDate = normalizeDateOnly(dto.checkinDate);

    // One endpoint covers both the first check-in of the day and a correction to it, so the
    // permission it needs depends on which this is. The lookup runs before the check and
    // selects nothing but an id, which is never returned: an unauthorised caller spends a
    // query and learns nothing.
    const existing = await this.checkinRepository.findOne({
      where: { profileId: dto.profileId, checkinDate: normalizedDate },
      select: { id: true },
    });
    await this.profilesService.requireProfilePermission(
      ownerId,
      dto.profileId,
      existing ? 'checkins.edit' : 'checkins.add',
    );

    await this.checkinRepository.upsert(
      {
        profileId: dto.profileId,
        checkinDate: normalizedDate,
        feelingScore: dto.feelingScore ?? null,
        medicationsTaken: dto.medicationsTaken ?? null,
        appetite: dto.appetite ?? null,
        sleepQuality: dto.sleepQuality ?? null,
        mood: dto.mood ?? null,
        notes: normalizeOptionalText(dto.notes),
        loggedById: context.userId,
        loggedByName: context.userFullName ?? context.userEmail,
      },
      {
        conflictPaths: ['profileId', 'checkinDate'],
        skipUpdateIfNoValuesChanged: true,
      },
    );

    const hydrated = await this.requireAccessibleCheckinForDate(ownerId, dto.profileId, normalizedDate);

    await this.logAudit(context, {
      action: 'log_checkin',
      resourceType: 'checkin',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        checkinDate: hydrated.checkinDate,
        mood: hydrated.mood,
        feelingScore: hydrated.feelingScore,
      },
    });

    return mapDailyCheckinEntity(hydrated);
  }

  private async requireAccessibleCheckinForDate(ownerId: string, profileId: string, checkinDate: string) {
    const checkin = await this.checkinRepository.findOne({
      where: {
        profileId,
        checkinDate,
      },
      relations: {
        profile: true,
      },
    });

    if (!checkin) {
      throw new NotFoundException('Daily check-in not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, checkin.profileId, 'checkins.view');
    return checkin;
  }

  private async logAudit(
    context: CheckinAuditContext,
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
