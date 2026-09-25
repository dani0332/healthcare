import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AppointmentEntity } from '../appointments/entities/appointment.entity';
import { BillEntity } from '../bills/entities/bill.entity';
import { CareFeedNoteEntity } from '../care-feed/entities/care-feed-note.entity';
import { DailyCheckinEntity } from '../checkins/entities/daily-checkin.entity';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { PreventiveCareEntity } from '../preventive-care/entities/preventive-care.entity';
import { SymptomJournalEntryEntity } from '../symptoms/entities/symptom-journal-entry.entity';
import { TodoEntity } from '../todos/entities/todo.entity';
import { VitalEntity } from '../vitals/entities/vital.entity';
import { PlatformSettingsService } from '../platform-config/platform-settings.service';
import { CircleMemberStatus } from '../shared/enums/domain.enums';
import { SEARCH_TYPE_ORDER, SearchResult, SearchResponse, SearchResultType } from './search.types';

type SearchAuditContext = {
  userId: string;
  userEmail: string;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

const RESULT_LIMIT_KEY = 'search.result_limit';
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
    @InjectRepository(BillEntity)
    private readonly billRepository: Repository<BillEntity>,
    @InjectRepository(DocumentEntity)
    private readonly documentRepository: Repository<DocumentEntity>,
    @InjectRepository(PreventiveCareEntity)
    private readonly preventiveCareRepository: Repository<PreventiveCareEntity>,
    @InjectRepository(ContactEntity)
    private readonly contactRepository: Repository<ContactEntity>,
    @InjectRepository(DailyCheckinEntity)
    private readonly checkinRepository: Repository<DailyCheckinEntity>,
    @InjectRepository(CareFeedNoteEntity)
    private readonly careFeedRepository: Repository<CareFeedNoteEntity>,
    @InjectRepository(TodoEntity)
    private readonly todoRepository: Repository<TodoEntity>,
    @InjectRepository(SymptomJournalEntryEntity)
    private readonly symptomRepository: Repository<SymptomJournalEntryEntity>,
    @InjectRepository(VitalEntity)
    private readonly vitalRepository: Repository<VitalEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly settingsService: PlatformSettingsService,
  ) {}

  async globalSearch(userId: string, query: string, context: SearchAuditContext): Promise<SearchResponse> {
    // Read once per search and reused across all eleven sub-queries, so one admin change
    // cannot make different sections of a single result set disagree.
    const resultLimit = await this.settingsService.getNumber(RESULT_LIMIT_KEY);
    const trimmed = normalizeQuery(query);
    const term = `%${trimmed.replace(/[%_]/g, '\\$&')}%`;
    const accessParams = { userId, activeCircleStatus: CircleMemberStatus.ACTIVE };

    const [medications, appointments, documents, bills, preventiveCare, contacts, checkins, notes, todos, symptoms, vitals] = await Promise.all([
      this.medicationRepository
        .createQueryBuilder('medication')
        .innerJoinAndSelect('medication.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('medication.deletedAt IS NULL')
        .andWhere(
          '(medication.name ILIKE :term OR medication.dosage ILIKE :term OR medication.frequency ILIKE :term OR medication.prescriptionNumber ILIKE :term OR medication.notes ILIKE :term)',
          { term },
        )
        .orderBy('medication.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.appointmentRepository
        .createQueryBuilder('appointment')
        .innerJoinAndSelect('appointment.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('appointment.deletedAt IS NULL')
        .andWhere('(appointment.title ILIKE :term OR appointment.doctorName ILIKE :term OR appointment.specialty ILIKE :term OR appointment.location ILIKE :term OR appointment.notes ILIKE :term)', { term })
        .orderBy('appointment.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.documentRepository
        .createQueryBuilder('document')
        .innerJoinAndSelect('document.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('document.deletedAt IS NULL')
        .andWhere('(document.name ILIKE :term OR document.description ILIKE :term OR document.originalFilename ILIKE :term)', { term })
        .orderBy('document.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.billRepository
        .createQueryBuilder('bill')
        .innerJoinAndSelect('bill.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('bill.deletedAt IS NULL')
        .andWhere('(bill.name ILIKE :term OR bill.notes ILIKE :term OR bill.receiptFilename ILIKE :term OR CAST(bill.category AS text) ILIKE :term OR CAST(bill.status AS text) ILIKE :term)', { term })
        .orderBy('bill.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.preventiveCareRepository
        .createQueryBuilder('preventiveCare')
        .innerJoinAndSelect('preventiveCare.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('(preventiveCare.careType ILIKE :term OR preventiveCare.providerName ILIKE :term OR preventiveCare.providerPhone ILIKE :term OR preventiveCare.providerAddress ILIKE :term OR preventiveCare.notes ILIKE :term)', { term })
        .orderBy('preventiveCare.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.contactRepository
        .createQueryBuilder('contact')
        .leftJoinAndSelect('contact.profile', 'profile')
        .where('contact.ownerId = :userId', { userId })
        .andWhere('contact.deletedAt IS NULL')
        .andWhere('(contact.profileId IS NULL OR profile.id IS NULL OR ' + ACCESSIBLE_PROFILE_FILTER + ')', accessParams)
        .andWhere(
          '(contact.firstName ILIKE :term OR contact.lastName ILIKE :term OR contact.organization ILIKE :term OR contact.title ILIKE :term OR contact.phone ILIKE :term OR contact.phoneAlt ILIKE :term OR contact.email ILIKE :term OR contact.address ILIKE :term OR contact.city ILIKE :term OR contact.state ILIKE :term OR contact.zip ILIKE :term OR contact.notes ILIKE :term OR CAST(contact.category AS text) ILIKE :term)',
          { term },
        )
        .orderBy('contact.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.checkinRepository
        .createQueryBuilder('checkin')
        .innerJoinAndSelect('checkin.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere(
          '(checkin.notes ILIKE :term OR checkin.loggedByName ILIKE :term OR CAST(checkin.mood AS text) ILIKE :term OR CAST(checkin.appetite AS text) ILIKE :term OR CAST(checkin.sleepQuality AS text) ILIKE :term OR CAST(checkin.medicationsTaken AS text) ILIKE :term OR CAST(checkin.feelingScore AS text) ILIKE :term OR CAST(checkin.checkinDate AS text) ILIKE :term)',
          { term },
        )
        .orderBy('checkin.checkinDate', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.careFeedRepository
        .createQueryBuilder('note')
        .innerJoinAndSelect('note.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('note.isDeleted = false')
        .andWhere('(note.content ILIKE :term OR note.authorName ILIKE :term)', { term })
        .orderBy('note.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.todoRepository
        .createQueryBuilder('todo')
        .innerJoinAndSelect('todo.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('todo.deletedAt IS NULL')
        .andWhere(
          '(todo.title ILIKE :term OR todo.description ILIKE :term OR todo.assignedToName ILIKE :term OR todo.assignedToEmail ILIKE :term OR CAST(todo.priority AS text) ILIKE :term OR CAST(todo.status AS text) ILIKE :term)',
          { term },
        )
        .orderBy('todo.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.symptomRepository
        .createQueryBuilder('symptom')
        .innerJoinAndSelect('symptom.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('symptom.deletedAt IS NULL')
        .andWhere('(symptom.symptom ILIKE :term OR symptom.duration ILIKE :term OR symptom.notes ILIKE :term OR symptom.loggedByName ILIKE :term)', { term })
        .orderBy('symptom.createdAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
      this.vitalRepository
        .createQueryBuilder('vital')
        .innerJoinAndSelect('vital.profile', 'profile')
        .where(ACCESSIBLE_PROFILE_FILTER, accessParams)
        .andWhere('vital.deletedAt IS NULL')
        .andWhere('(CAST(vital.vitalType AS text) ILIKE :term OR vital.notes ILIKE :term OR vital.loggedByName ILIKE :term)', { term })
        .orderBy('vital.updatedAt', 'DESC')
        .limit(resultLimit)
        .getMany(),
    ]);

    const results = [
      ...medications.map((item) =>
        toResult({
          id: item.id,
          type: 'medication',
          title: item.name,
          snippet: buildSnippet([item.dosage, item.frequency, item.prescriptionNumber ? `Rx # ${item.prescriptionNumber}` : null, item.notes]),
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
      ...bills.map((item) =>
        toResult({
          id: item.id,
          type: 'bill',
          title: item.name,
          snippet: buildSnippet([item.category, item.status, item.amount ? `$${item.amount}` : null, item.dueDate ? `Due ${item.dueDate}` : null, item.notes]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 78,
        }),
      ),
      ...preventiveCare.map((item) =>
        toResult({
          id: item.id,
          type: 'preventive_care',
          title: item.careType,
          snippet: buildSnippet([item.providerName, item.nextDueDate ? `Next due ${item.nextDueDate}` : null, item.notes]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 76,
        }),
      ),
      ...contacts.map((item) =>
        toResult({
          id: item.id,
          type: 'contact',
          title: buildSnippet([item.firstName, item.lastName]) || item.organization || 'Contact',
          snippet: buildSnippet([item.organization, item.title, item.phone, item.email, item.category, item.notes]),
          profileId: item.profileId ?? '',
          profileName: item.profile?.fullName ?? 'All profiles',
          updatedAt: item.updatedAt,
          rank: 74,
        }),
      ),
      ...checkins.map((item) =>
        toResult({
          id: item.id,
          type: 'checkin',
          title: `Daily check-in - ${item.checkinDate}`,
          snippet: buildSnippet([
            item.feelingScore != null ? `Feeling ${item.feelingScore}` : null,
            item.mood,
            item.appetite,
            item.sleepQuality,
            item.notes,
          ]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: new Date(`${item.checkinDate}T00:00:00.000Z`),
          rank: 72,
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
      ...todos.map((item) =>
        toResult({
          id: item.id,
          type: 'todo',
          title: item.title,
          snippet: buildSnippet([item.description, item.assignedToName ? `Assigned to ${item.assignedToName}` : null, item.status, item.priority]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.updatedAt,
          rank: 65,
        }),
      ),
      ...symptoms.map((item) =>
        toResult({
          id: item.id,
          type: 'symptom',
          title: item.symptom,
          snippet: buildSnippet([
            item.severity != null ? `Severity ${item.severity}` : null,
            item.duration,
            item.loggedByName ? `Logged by ${item.loggedByName}` : null,
            item.notes,
          ]),
          profileId: item.profileId,
          profileName: item.profile.fullName,
          updatedAt: item.createdAt,
          rank: 62,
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
      .slice(0, resultLimit);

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
