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
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('checkinDate is invalid.');
  }

  return parsed.toISOString().slice(0, 10);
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
    const builder = this.checkinRepository
      .createQueryBuilder('checkin')
      .leftJoinAndSelect('checkin.profile', 'profile')
      .where('profile.ownerId = :ownerId', { ownerId });

    if (query.profileId) {
      builder.andWhere('checkin.profileId = :profileId', { profileId: query.profileId });
    }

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
    await this.profilesService.requireOwnedProfileEntity(ownerId, dto.profileId);
    const normalizedDate = normalizeDateOnly(dto.checkinDate);

    let checkin = await this.checkinRepository.findOne({
      where: {
        profileId: dto.profileId,
        checkinDate: normalizedDate,
      },
      relations: {
        profile: true,
      },
    });

    if (!checkin) {
      checkin = this.checkinRepository.create({
        profileId: dto.profileId,
        checkinDate: normalizedDate,
      });
    }

    checkin.feelingScore = dto.feelingScore ?? null;
    checkin.medicationsTaken = dto.medicationsTaken ?? null;
    checkin.appetite = dto.appetite ?? null;
    checkin.sleepQuality = dto.sleepQuality ?? null;
    checkin.mood = dto.mood ?? null;
    checkin.notes = normalizeOptionalText(dto.notes);
    checkin.loggedById = context.userId;
    checkin.loggedByName = context.userFullName ?? context.userEmail;

    const saved = await this.checkinRepository.save(checkin);
    const hydrated = await this.requireOwnedCheckin(ownerId, saved.id);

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

  private async requireOwnedCheckin(ownerId: string, checkinId: string) {
    const checkin = await this.checkinRepository.findOne({
      where: {
        id: checkinId,
        profile: {
          ownerId,
        },
      },
      relations: {
        profile: true,
      },
    });

    if (!checkin) {
      throw new NotFoundException('Daily check-in not found.');
    }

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
