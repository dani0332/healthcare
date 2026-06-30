import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AppointmentEntity } from '../appointments/entities/appointment.entity';
import { CareFeedNoteEntity } from '../care-feed/entities/care-feed-note.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { VitalEntity } from '../vitals/entities/vital.entity';
import { CircleMemberStatus } from '../shared/enums/domain.enums';
import { SEARCH_TYPE_ORDER, SearchResult, SearchResponse, SearchResultType } from './search.types';

type SearchAuditContext = {
  userId: string;
  userEmail: string;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

const RESULT_LIMIT = 50;
const ACCESSIBLE_PROFILE_FILTER = `(
  profile.ownerId = :userId
  OR profile.id IN (
    SELECT circle_member.profile_id
    FROM care_circle_members circle_member
    WHERE circle_member.user_id = :userId
      AND circle_member.status = :activeCircleStatus
      AND circle_member.invite_accepted = true
  )
)`;

function normalizeQuery(query: string) {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    throw new BadRequestException('Search query must be at least 2 characters.');
  }
  if (trimmed.length > 100) {
    throw new BadRequestException('Search query is too long.');
  }
  return trimmed;
}

function buildSnippet(parts: Array<string | null | undefined>) {
  return parts.map((part) => part?.trim()).filter((part): part is string => Boolean(part)).join(' - ');
}

function toResult(input: {
  id: string;
  type: SearchResultType;
  title: string;
  snippet: string;
  profileId: string;
  profileName: string;
  updatedAt: Date;
  rank: number;
}): SearchResult {
  return {
    id: input.id,
    result_type: input.type,
    title: input.title,
    snippet: input.snippet,
    profile_id: input.profileId,
    profile_name: input.profileName,
    updated_at: input.updatedAt.toISOString(),
    rank: input.rank,
  };
}

@Injectable()
export class SearchService {
  constructor(
    @InjectRepository(MedicationEntity)
    private readonly medicationRepository: Repository<MedicationEntity>,
    @InjectRepository(AppointmentEntity)
    private readonly appointmentRepository: Repository<AppointmentEntity>,
    @InjectRepository(DocumentEntity)
    private readonly documentRepository: Repository<DocumentEntity>,
    @InjectRepository(CareFeedNoteEntity)
    private readonly careFeedRepository: Repository<CareFeedNoteEntity>,
    @InjectRepository(VitalEntity)
    private readonly vitalRepository: Repository<VitalEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
  ) {}

  async globalSearch(userId: string, query: string, context: SearchAuditContext): Promise<SearchResponse> {
    const trimmed = normalizeQuery(query);
    const term = `%${trimmed.replace(/[%_]/g, '\\$&')}%`;
    const accessParams = { userId, activeCircleStatus: CircleMemberStatus.ACTIVE };

    const [medications, appointments, documents, notes, vitals] = await Promise.all([
      this.medicationRepository
        .createQueryBuilder('medication')
        .innerJoinAndSelect('medication.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('medication.deletedAt IS NULL')
        .andWhere('(medication.name ILIKE :term OR medication.dosage ILIKE :term OR medication.frequency ILIKE :term OR medication.notes ILIKE :term)', { term })
        .orderBy('medication.updatedAt', 'DESC')
        .limit(RESULT_LIMIT)
        .getMany(),
      this.appointmentRepository
        .createQueryBuilder('appointment')
        .innerJoinAndSelect('appointment.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('appointment.deletedAt IS NULL')
        .andWhere('(appointment.title ILIKE :term OR appointment.doctorName ILIKE :term OR appointment.specialty ILIKE :term OR appointment.location ILIKE :term OR appointment.notes ILIKE :term)', { term })
        .orderBy('appointment.updatedAt', 'DESC')
        .limit(RESULT_LIMIT)
        .getMany(),
      this.documentRepository
        .createQueryBuilder('document')
        .innerJoinAndSelect('document.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('document.deletedAt IS NULL')
        .andWhere('(document.name ILIKE :term OR document.description ILIKE :term OR document.originalFilename ILIKE :term)', { term })
        .orderBy('document.updatedAt', 'DESC')
        .limit(RESULT_LIMIT)
        .getMany(),
      this.careFeedRepository
        .createQueryBuilder('note')
        .innerJoinAndSelect('note.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('note.isDeleted = false')
        .andWhere('(note.content ILIKE :term OR note.authorName ILIKE :term)', { term })
        .orderBy('note.updatedAt', 'DESC')
        .limit(RESULT_LIMIT)
        .getMany(),
      this.vitalRepository
        .createQueryBuilder('vital')
        .innerJoinAndSelect('vital.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('vital.deletedAt IS NULL')
        .andWhere('(CAST(vital.vitalType AS text) ILIKE :term OR vital.notes ILIKE :term OR vital.loggedByName ILIKE :term)', { term })
        .orderBy('vital.updatedAt', 'DESC')
        .limit(RESULT_LIMIT)
        .getMany(),
    ]);

    const results = [
      ...medications.map((item) =>
        toResult({
          id: item.id,
          type: 'medication',
          title: item.name,
          snippet: buildSnippet([item.dosage, item.frequency, item.notes]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 100,
        }),
      ),
      ...appointments.map((item) =>
        toResult({
          id: item.id,
          type: 'appointment',
          title: item.title,
          snippet: buildSnippet([item.doctorName, item.specialty, item.location, item.notes]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 90,
        }),
      ),
      ...documents.map((item) =>
        toResult({
          id: item.id,
          type: 'document',
          title: item.name,
          snippet: buildSnippet([item.description, item.originalFilename, item.category]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 80,
        }),
      ),
      ...notes.map((item) =>
        toResult({
          id: item.id,
          type: 'care_feed',
          title: item.content.slice(0, 90),
          snippet: buildSnippet([item.authorName, item.content]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 70,
        }),
      ),
      ...vitals.map((item) =>
        toResult({
          id: item.id,
          type: 'vital',
          title: item.vitalType.replace(/_/g, ' '),
          snippet: buildSnippet([item.notes, item.loggedByName]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 60,
        }),
      ),
    ]
      .sort((a, b) => b.rank - a.rank || b.updated_at.localeCompare(a.updated_at))
      .slice(0, RESULT_LIMIT);

    const grouped = SEARCH_TYPE_ORDER.reduce<Record<string, SearchResult[]>>((acc, type) => {
      const typeResults = results.filter((result) => result.result_type === type);
      if (typeResults.length > 0) {
        acc[type] = typeResults;
      }
      return acc;
    }, {});

    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userEmail,
        action: 'search',
        resourceType: 'profile',
        resourceId: null,
        profileId: null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: { query: trimmed, resultCount: results.length },
      }),
    );

    return {
      results,
      grouped,
      total: results.length,
      query: trimmed,
    };
  }
}
