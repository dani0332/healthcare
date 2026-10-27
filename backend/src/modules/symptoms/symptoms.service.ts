import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { S3StorageService } from '../storage/storage.service';
import { BufferedUploadFile } from '../storage/types';
import { CreateSymptomDto } from './dto/create-symptom.dto';
import { ListSymptomsQueryDto } from './dto/list-symptoms-query.dto';
import { UpdateSymptomDto } from './dto/update-symptom.dto';
import { SymptomJournalEntryEntity } from './entities/symptom-journal-entry.entity';
import { mapSymptomJournalEntry } from './symptoms.mapper';

const MAX_SYMPTOM_PHOTO_BYTES = 10 * 1024 * 1024;
const ALLOWED_SYMPTOM_PHOTO_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
]);

type SymptomsAuditContext = {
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

function sanitizeFilename(name: string) {
  const base = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim();
  return base.slice(0, 180) || 'photo';
}

function matchesSignature(file: BufferedUploadFile, signatures: number[][]) {
  const bytes = new Uint8Array(file.buffer.subarray(0, 12));
  return signatures.some((signature) => signature.every((value, index) => bytes[index] === value));
}

function assertSymptomPhotoSignature(file: BufferedUploadFile) {
  if (file.mimetype === 'image/jpeg' && !matchesSignature(file, [[0xff, 0xd8, 0xff]])) {
    throw new BadRequestException('File type could not be verified. Please upload a valid image.');
  }

  if (file.mimetype === 'image/png' && !matchesSignature(file, [[0x89, 0x50, 0x4e, 0x47]])) {
    throw new BadRequestException('File type could not be verified. Please upload a valid image.');
  }

  if (
    file.mimetype === 'image/webp' &&
    !matchesSignature(file, [[0x52, 0x49, 0x46, 0x46]])
  ) {
    throw new BadRequestException('File type could not be verified. Please upload a valid image.');
  }

  if (file.mimetype === 'image/heic') {
    const bytes = new Uint8Array(file.buffer.subarray(0, 12));
    if (
      bytes.length < 12 ||
      bytes[4] !== 0x66 ||
      bytes[5] !== 0x74 ||
      bytes[6] !== 0x79 ||
      bytes[7] !== 0x70
    ) {
      throw new BadRequestException('File type could not be verified. Please upload a valid image.');
    }
  }
}

@Injectable()
export class SymptomsService {
  constructor(
    @InjectRepository(SymptomJournalEntryEntity)
    private readonly symptomRepository: Repository<SymptomJournalEntryEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
    private readonly storageService: S3StorageService,
  ) {}

  async listSymptoms(ownerId: string, query: ListSymptomsQueryDto, context: SymptomsAuditContext) {
    if (query.from && query.to && new Date(query.from) > new Date(query.to)) {
      throw new BadRequestException('The start date must be before the end date.');
    }

    const accessibleProfile = query.profileId
      ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'symptoms.view')
      : null;

    const builder = this.symptomRepository
      .createQueryBuilder('symptom')
      .leftJoinAndSelect('symptom.profile', 'profile')
      .where(
        accessibleProfile ? 'symptom.profileId = :profileId' : 'profile.ownerId = :ownerId',
        accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId },
      )
      .andWhere('symptom.deletedAt IS NULL');

    if (query.from) {
      builder.andWhere('symptom.occurredAt >= :from', { from: query.from });
    } else {
      const since = new Date();
      since.setDate(since.getDate() - 30);
      builder.andWhere('symptom.occurredAt >= :from', { from: since.toISOString() });
    }

    if (query.to) {
      builder.andWhere('symptom.occurredAt <= :to', { to: query.to });
    }

    const symptoms = await builder
      .orderBy('symptom.occurredAt', 'DESC')
      .addOrderBy('symptom.createdAt', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'view_symptoms',
      resourceType: 'symptom',
      profileId: query.profileId ?? null,
      metadata: {
        count: symptoms.length,
        from: query.from ?? null,
        to: query.to ?? null,
      },
    });

    return symptoms.map((entry) => mapSymptomJournalEntry(entry, this.storageService));
  }

  async createSymptom(ownerId: string, dto: CreateSymptomDto, context: SymptomsAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'symptoms.add');

    const symptom = dto.symptom.trim();
    if (!symptom) {
      throw new BadRequestException('Please enter a symptom.');
    }

    const occurredAt = new Date(dto.occurredAt);
    if (Number.isNaN(occurredAt.getTime()) || occurredAt.getTime() > Date.now()) {
      throw new BadRequestException('occurredAt is invalid.');
    }

    const entry = this.symptomRepository.create({
      profileId: dto.profileId,
      symptom,
      severity: dto.severity,
      duration: normalizeOptionalText(dto.duration),
      notes: normalizeOptionalText(dto.notes),
      occurredAt,
      photoKey: null,
      loggedById: context.userId,
      loggedByName: context.userFullName ?? context.userEmail,
    });

    const saved = await this.symptomRepository.save(entry);
    const hydrated = await this.requireAccessibleSymptom(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'log_symptom',
      resourceType: 'symptom',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        symptom: hydrated.symptom,
        severity: hydrated.severity,
      },
    });

    return mapSymptomJournalEntry(hydrated, this.storageService);
  }

  async getSymptom(ownerId: string, id: string, context: SymptomsAuditContext) {
    const entry = await this.requireAccessibleSymptom(ownerId, id);

    await this.logAudit(context, {
      action: 'view_symptoms',
      resourceType: 'symptom',
      resourceId: entry.id,
      profileId: entry.profileId,
    });

    return mapSymptomJournalEntry(entry, this.storageService);
  }

  async updateSymptom(ownerId: string, id: string, dto: UpdateSymptomDto, context: SymptomsAuditContext) {
    const entry = await this.requireWritableSymptom(ownerId, id);

    if (dto.profileId && dto.profileId !== entry.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'symptoms.edit');
      entry.profileId = dto.profileId;
    }

    if (dto.symptom !== undefined) {
      const symptom = dto.symptom.trim();
      if (!symptom) {
        throw new BadRequestException('Please enter a symptom.');
      }
      entry.symptom = symptom;
    }

    if (dto.severity !== undefined) {
      entry.severity = dto.severity;
    }

    if (dto.duration !== undefined) {
      entry.duration = normalizeOptionalText(dto.duration);
    }

    if (dto.notes !== undefined) {
      entry.notes = normalizeOptionalText(dto.notes);
    }

    if (dto.occurredAt !== undefined) {
      const occurredAt = new Date(dto.occurredAt);
      if (Number.isNaN(occurredAt.getTime()) || occurredAt.getTime() > Date.now()) {
        throw new BadRequestException('occurredAt is invalid.');
      }
      entry.occurredAt = occurredAt;
    }

    const saved = await this.symptomRepository.save(entry);
    const hydrated = await this.requireAccessibleSymptom(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'update_symptom',
      resourceType: 'symptom',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        symptom: hydrated.symptom,
        severity: hydrated.severity,
      },
    });

    return mapSymptomJournalEntry(hydrated, this.storageService);
  }

  async getSymptomPhotoUrl(ownerId: string, id: string, context: SymptomsAuditContext) {
    const entry = await this.requireAccessibleSymptom(ownerId, id);
    if (!entry.photoKey) {
      throw new NotFoundException('Symptom photo not found.');
    }

    const photoUrl = this.storageService.buildPrivateImageUrl(entry.photoKey);
    if (!photoUrl) {
      throw new ServiceUnavailableException('Symptom photo storage is not configured.');
    }

    await this.logAudit(context, {
      action: 'view_symptom_photo',
      resourceType: 'symptom_photo',
      resourceId: entry.id,
      profileId: entry.profileId,
    });

    return {
      url: photoUrl,
    };
  }

  async uploadSymptomPhoto(
    ownerId: string,
    id: string,
    file: BufferedUploadFile | undefined,
    context: SymptomsAuditContext,
  ) {
    const entry = await this.requireWritableSymptom(ownerId, id);
    this.validateSymptomPhoto(file);

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Symptom photo storage is not configured.');
    }

    if (entry.photoKey) {
      await this.storageService.destroyPrivateImage(entry.photoKey);
    }

    const upload = await this.storageService.uploadPrivateImage(
      {
        ...file,
        originalname: sanitizeFilename(file.originalname),
      },
      `${ownerId}/${entry.profileId}/symptoms`,
      `symptom-${entry.id}`,
    );

    entry.photoKey = upload.publicId;
    const saved = await this.symptomRepository.save(entry);

    await this.logAudit(context, {
      action: 'upload_symptom_photo',
      resourceType: 'symptom_photo',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: {
        bytes: upload.bytes,
      },
    });

    const hydrated = await this.requireAccessibleSymptom(ownerId, saved.id);
    return mapSymptomJournalEntry(hydrated, this.storageService);
  }

  async deleteSymptom(ownerId: string, id: string, context: SymptomsAuditContext) {
    const entry = await this.requireWritableSymptom(ownerId, id, 'symptoms.delete');

    if (entry.photoKey) {
      await this.storageService.destroyPrivateImage(entry.photoKey);
    }

    await this.symptomRepository.softDelete(entry.id);

    await this.logAudit(context, {
      action: 'delete_symptom',
      resourceType: 'symptom',
      resourceId: entry.id,
      profileId: entry.profileId,
      metadata: {
        symptom: entry.symptom,
      },
    });

    return { message: 'Symptom entry deleted successfully.' };
  }

  async deleteSymptomPhoto(ownerId: string, id: string, _photoId: string, context: SymptomsAuditContext) {
    const entry = await this.requireWritableSymptom(ownerId, id);
    if (!entry.photoKey) {
      throw new NotFoundException('Symptom photo not found.');
    }

    await this.storageService.destroyPrivateImage(entry.photoKey);
    entry.photoKey = null;
    const saved = await this.symptomRepository.save(entry);

    await this.logAudit(context, {
      action: 'delete_symptom_photo',
      resourceType: 'symptom_photo',
      resourceId: saved.id,
      profileId: saved.profileId,
    });

    const hydrated = await this.requireAccessibleSymptom(ownerId, saved.id);
    return mapSymptomJournalEntry(hydrated, this.storageService);
  }

  private async requireAccessibleSymptom(ownerId: string, id: string) {
    const entry = await this.symptomRepository.findOne({
      where: {
        id,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
      },
    });

    if (!entry) {
      throw new NotFoundException('Symptom entry not found.');
    }

    await this.profilesService.requireProfilePermission(ownerId, entry.profileId, 'symptoms.view');
    return entry;
  }

  private async requireWritableSymptom(ownerId: string, id: string, permission = 'symptoms.edit') {
    const entry = await this.requireAccessibleSymptom(ownerId, id);
    await this.profilesService.requireProfilePermission(ownerId, entry.profileId, permission);
    return entry;
  }

  private validateSymptomPhoto(file: BufferedUploadFile | undefined): asserts file is BufferedUploadFile {
    if (!file) {
      throw new BadRequestException('Please choose a file to upload.');
    }

    if (file.size <= 0) {
      throw new BadRequestException('This file appears to be empty.');
    }

    if (file.size > MAX_SYMPTOM_PHOTO_BYTES) {
      throw new BadRequestException('This file is too large. Maximum size is 10 MB.');
    }

    if (!ALLOWED_SYMPTOM_PHOTO_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Only JPEG, PNG, WebP, and HEIC images are allowed for symptom photos.');
    }

    assertSymptomPhotoSignature(file);
  }

  private async logAudit(
    context: SymptomsAuditContext,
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
