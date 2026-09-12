import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { S3StorageService } from '../storage/storage.service';
import { BufferedUploadFile } from '../storage/types';
import { CreateMedicationDto } from './dto/create-medication.dto';
import { ImportMedicationsDto } from './dto/import-medications.dto';
import { ListMedicationsQueryDto } from './dto/list-medications-query.dto';
import { RecordMedicationDoseDto } from './dto/record-medication-dose.dto';
import { TodayDoseQueryDto } from './dto/today-dose-query.dto';
import { UpdateMedicationStatusDto } from './dto/update-medication-status.dto';
import { UpdateMedicationDto } from './dto/update-medication.dto';
import { MedicationDoseEntity } from './entities/medication-dose.entity';
import { MedicationEntity } from './entities/medication.entity';
import { mapMedicationEntity } from './medications.mapper';

type MedicationAuditContext = {
  userId: string;
  userEmail: string;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

const MAX_MEDICATION_ATTACHMENT_BYTES = 10 * 1024 * 1024;

function sanitizeAttachmentFilename(name: string) {
  const safe = name.replace(/[/\\]/g, '').replace(/[^\w.\-()+ ]/g, '_').trim();
  return safe.slice(0, 180) || 'attachment';
}

function validateAttachmentFile(file: BufferedUploadFile | undefined) {
  if (!file) {
    throw new BadRequestException('Please choose a file to upload.');
  }
  if (file.size <= 0) {
    throw new BadRequestException('The selected file is empty.');
  }
  if (file.size > MAX_MEDICATION_ATTACHMENT_BYTES) {
    throw new BadRequestException('Attachment must be under 10MB.');
  }
  return file;
}

export type InteractionWarning = {
  medication1: string;
  medication2: string;
  medication1Id: string;
  medication2Id: string;
  severity: 'mild' | 'moderate' | 'severe';
  description: string;
  source: 'OpenFDA';
};

type OpenFdaNdcResult = {
  brand_name?: unknown;
  generic_name?: unknown;
};

type RxNormDrugsResponse = {
  drugGroup?: {
    conceptGroup?: Array<{
      conceptProperties?: Array<{
        name?: unknown;
      }>;
    }>;
  };
};

type OpenFdaLabelResult = {
  indications_and_usage?: unknown;
  warnings_and_cautions?: unknown;
  adverse_reactions?: unknown;
};

function readFdaName(value: unknown) {
  if (typeof value === 'string') return value.trim();
  if (Array.isArray(value)) return value.map((item) => String(item).trim()).filter(Boolean).join(', ');
  return '';
}

function cleanMedicationSuggestionName(value: unknown) {
  let text = readFdaName(value)
    .replace(/\s+/g, ' ')
    .replace(/\s+\(.*\)$/, (match) => (match.length > 48 ? '' : match))
    .trim();

  if (!text) return null;
  if (text.includes(',') || text.split(/\s+/).length > 8 || text.length > 90) return null;
  return text;
}

function formatMedicationSuggestion(result: OpenFdaNdcResult) {
  const brand = cleanMedicationSuggestionName(result.brand_name);
  const generic = cleanMedicationSuggestionName(result.generic_name);
  if (brand && generic && brand.toLowerCase() !== generic.toLowerCase()) {
    const combined = `${brand} (${generic})`;
    return combined.length <= 90 ? combined : brand;
  }
  return brand || generic || null;
}

function collectMedicationSuggestions(values: Array<string | null>) {
  const seen = new Set<string>();
  return values
    .filter((name): name is string => Boolean(name))
    .sort((first, second) => first.localeCompare(second, undefined, { sensitivity: 'base' }))
    .filter((name) => {
      const key = name.toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 8);
}

function readFdaLabelText(value: unknown) {
  const text = Array.isArray(value) ? value.map((item) => String(item)).join(' ') : typeof value === 'string' ? value : '';
  return stripFdaSectionNumber(text.replace(/\s+/g, ' ').trim()).slice(0, 1000);
}

function stripFdaSectionNumber(value: string | null | undefined) {
  if (!value) return '';
  return value
    .trim()
    .replace(/^\d+\s+[A-Z][A-Z\s&,/-]+(?=\s+[A-Z][a-z]|\s+[a-z])/g, '')
    .replace(/^\d+\s+/g, '')
    .replace(/\(\s*\d+(\.\d+)?\s*\)/g, '.')
    .replace(/\d+\.\d+\s+[A-Z][a-z]+.*$/g, '')
    .replace(/\s+\./g, '.')
    .replace(/\.{2,}/g, '.')
    .replace(/\.\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function normalizeImportField(value: string | undefined | null) {
  return value?.replace(/^[=+\-@\t\r]/, '').trim() ?? '';
}

function resolveDoseDate(value?: string | null) {
  const parsed = value ? new Date(value) : new Date();
  if (Number.isNaN(parsed.getTime())) {
    throw new BadRequestException('Dose time is invalid.');
  }

  return parsed;
}

function resolveDoseDay(value?: string | null) {
  return resolveDoseDate(value).toISOString().slice(0, 10);
}

function extractInteractionText(result: { drug_interactions?: string[] | string } | undefined): string {
  const raw = result?.drug_interactions;
  if (raw == null) return '';
  if (Array.isArray(raw)) return raw.map((item) => String(item).trim()).filter(Boolean).join('\n\n');
  return String(raw).trim();
}

function classifySeverity(text: string): InteractionWarning['severity'] {
  const severe = /\b(serious|severe|fatal|contraindicated|avoid|death)\b/i;
  const moderate = /\b(caution|monitor|increase|decrease|reduce|adjust)\b/i;
  if (severe.test(text)) return 'severe';
  if (moderate.test(text)) return 'moderate';
  return 'mild';
}

function nameAppearsInText(haystackLower: string, drugName: string) {
  const clean = drugName.trim().toLowerCase();
  if (clean.length < 2) return false;
  if (clean.length >= 4) {
    const escaped = clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(haystackLower);
  }
  return haystackLower.includes(clean);
}

function pairKey(first: string, second: string) {
  return first < second ? `${first}::${second}` : `${second}::${first}`;
}

@Injectable()
export class MedicationsService {
  constructor(
    @InjectRepository(MedicationEntity)
    private readonly medicationRepository: Repository<MedicationEntity>,
    @InjectRepository(MedicationDoseEntity)
    private readonly medicationDoseRepository: Repository<MedicationDoseEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
    private readonly storageService: S3StorageService,
  ) {}

  async listMedications(ownerId: string, query: ListMedicationsQueryDto, context: MedicationAuditContext) {
    const accessibleProfile = query.profileId ? await this.profilesService.requireAccessibleProfileEntity(ownerId, query.profileId) : null;
    const builder = this.medicationRepository
      .createQueryBuilder('medication')
      .leftJoinAndSelect('medication.profile', 'profile')
      .where(accessibleProfile ? 'medication.profileId = :profileId' : 'profile.ownerId = :ownerId', accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId })
      .andWhere('medication.deletedAt IS NULL');

    if (typeof query.isActive === 'boolean') {
      builder.andWhere('medication.isActive = :isActive', { isActive: query.isActive });
    }

    const medications = await builder
      .orderBy('medication.isActive', 'DESC')
      .addOrderBy('medication.refillDate', 'ASC', 'NULLS LAST')
      .addOrderBy('medication.createdAt', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'list_medications',
      resourceType: 'medication',
      profileId: query.profileId ?? null,
      metadata: {
        count: medications.length,
        filteredByActive: typeof query.isActive === 'boolean' ? query.isActive : 'all',
      },
    });

    return medications.map((medication) => mapMedicationEntity(medication, this.storageService));
  }

  async getMedication(ownerId: string, medicationId: string, context: MedicationAuditContext) {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);

    await this.logAudit(context, {
      action: 'view_medication',
      resourceType: 'medication',
      resourceId: medication.id,
      profileId: medication.profileId,
    });

    return mapMedicationEntity(medication, this.storageService);
  }

  async createMedication(ownerId: string, dto: CreateMedicationDto, context: MedicationAuditContext) {
    await this.profilesService.requireWritableProfileEntity(ownerId, dto.profileId);
    const name = dto.name.trim();
    if (!name) {
      throw new BadRequestException('Please enter a medication name.');
    }

    const medication = this.medicationRepository.create({
      profileId: dto.profileId,
      name,
      dosage: normalizeText(dto.dosage),
      frequency: normalizeText(dto.frequency),
      prescribingDoctor: normalizeText(dto.prescribingDoctor),
      pharmacy: normalizeText(dto.pharmacy),
      refillDate: normalizeText(dto.refillDate),
      startDate: normalizeText(dto.startDate),
      endDate: normalizeText(dto.endDate),
      refillsRemaining: dto.refillsRemaining ?? null,
      prescriptionNumber: normalizeText(dto.prescriptionNumber),
      uses: normalizeText(dto.uses),
      sideEffects: normalizeText(dto.sideEffects),
      notes: normalizeText(dto.notes),
      isActive: dto.isActive ?? true,
      needsReview: dto.needsReview ?? false,
    });

    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireAccessibleMedication(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'create_medication',
      resourceType: 'medication',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
        isActive: hydrated.isActive,
      },
    });

    return mapMedicationEntity(hydrated, this.storageService);
  }

  async updateMedication(ownerId: string, medicationId: string, dto: UpdateMedicationDto, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);

    if (dto.profileId && dto.profileId !== medication.profileId) {
      await this.profilesService.requireWritableProfileEntity(ownerId, dto.profileId);
      medication.profileId = dto.profileId;
    }

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Please enter a medication name.');
      }
      medication.name = name;
      const details = await this.getMedicationDetails(name);
      if (details) {
        medication.uses = normalizeText(details.uses);
        medication.sideEffects = normalizeText(details.sideEffects);
      }
    }

    if (dto.dosage !== undefined) {
      medication.dosage = normalizeText(dto.dosage);
    }

    if (dto.frequency !== undefined) {
      medication.frequency = normalizeText(dto.frequency);
    }

    if (dto.prescribingDoctor !== undefined) {
      medication.prescribingDoctor = normalizeText(dto.prescribingDoctor);
    }

    if (dto.pharmacy !== undefined) {
      medication.pharmacy = normalizeText(dto.pharmacy);
    }

    if (dto.refillDate !== undefined) {
      medication.refillDate = normalizeText(dto.refillDate);
    }

    if (dto.startDate !== undefined) {
      medication.startDate = normalizeText(dto.startDate);
    }

    if (dto.endDate !== undefined) {
      medication.endDate = normalizeText(dto.endDate);
    }

    if (dto.refillsRemaining !== undefined) {
      medication.refillsRemaining = dto.refillsRemaining;
    }

    if (dto.prescriptionNumber !== undefined) {
      medication.prescriptionNumber = normalizeText(dto.prescriptionNumber);
    }

    if (dto.notes !== undefined) {
      medication.notes = normalizeText(dto.notes);
    }

    if (dto.isActive !== undefined) {
      medication.isActive = dto.isActive;
    }

    if (dto.needsReview !== undefined) {
      medication.needsReview = dto.needsReview;
    }

    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireAccessibleMedication(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'update_medication',
      resourceType: 'medication',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
        isActive: hydrated.isActive,
      },
    });

    return mapMedicationEntity(hydrated, this.storageService);
  }

  async uploadMedicationAttachment(ownerId: string, medicationId: string, file: BufferedUploadFile | undefined, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    const uploadFile = validateAttachmentFile(file);

    if (!this.storageService.isConfigured()) {
      throw new ServiceUnavailableException('Medication attachment storage is not configured.');
    }

    if (medication.attachmentKey) {
      await this.storageService.destroyRawFile(medication.attachmentKey);
    }

    const originalname = sanitizeAttachmentFilename(uploadFile.originalname);
    const upload = await this.storageService.uploadPrivateRawFile(
      { ...uploadFile, originalname },
      `${ownerId}/${medication.profileId}/medications`,
      `medication-${medication.id}`,
    );

    medication.attachmentKey = upload.publicId;
    medication.attachmentFilename = originalname;
    medication.attachmentMimeType = uploadFile.mimetype || 'application/octet-stream';
    medication.attachmentSize = String(upload.bytes ?? uploadFile.size);

    const saved = await this.medicationRepository.save(medication);

    await this.logAudit(context, {
      action: 'upload_medication_attachment',
      resourceType: 'medication',
      resourceId: saved.id,
      profileId: saved.profileId,
      metadata: { filename: originalname, bytes: upload.bytes ?? uploadFile.size },
    });

    return mapMedicationEntity(saved, this.storageService);
  }

  async importMedications(ownerId: string, dto: ImportMedicationsDto, context: MedicationAuditContext) {
    await this.profilesService.requireWritableProfileEntity(ownerId, dto.profileId);

    const rows = dto.medications
      .map((item) => ({
        profileId: dto.profileId,
        name: normalizeImportField(item.name),
        dosage: normalizeImportField(item.dosage),
        frequency: normalizeImportField(item.frequency),
        prescribingDoctor: normalizeImportField(item.prescribingDoctor),
        pharmacy: normalizeImportField(item.pharmacy),
        refillDate: normalizeImportField(item.refillDate),
        refillsRemaining: item.refillsRemaining ?? null,
        prescriptionNumber: normalizeImportField(item.prescriptionNumber),
        uses: normalizeImportField(item.uses),
        sideEffects: normalizeImportField(item.sideEffects),
        notes: normalizeImportField(item.notes),
        needsReview: item.needsReview ?? false,
        isActive: item.isActive ?? true,
      }))
      .filter((item) => item.name);

    if (rows.length === 0) {
      throw new BadRequestException('No valid medications were supplied for import.');
    }

    const existing = await this.medicationRepository.find({
      where: {
        profileId: dto.profileId,
        deletedAt: IsNull(),
      },
      select: {
        id: true,
        name: true,
      },
    });

    const existingNames = new Set(existing.map((item) => item.name.trim().toLowerCase()));
    const seenNames = new Set(existingNames);
    const importable = rows.filter((item) => {
      const normalizedName = item.name.toLowerCase();
      if (seenNames.has(normalizedName)) {
        return false;
      }
      seenNames.add(normalizedName);
      return true;
    });

    if (importable.length === 0) {
      return { imported: 0, skippedDuplicates: rows.length, firstNeedsReviewMedicationId: null };
    }

    const created = await this.medicationRepository.save(
      importable.map((item) =>
        this.medicationRepository.create({
          profileId: dto.profileId,
          name: item.name,
          dosage: normalizeText(item.dosage),
          frequency: normalizeText(item.frequency),
          prescribingDoctor: normalizeText(item.prescribingDoctor),
          pharmacy: normalizeText(item.pharmacy),
          refillDate: normalizeText(item.refillDate),
          refillsRemaining: item.refillsRemaining,
          prescriptionNumber: normalizeText(item.prescriptionNumber),
          uses: normalizeText(item.uses),
          sideEffects: normalizeText(item.sideEffects),
          notes: item.needsReview ? `[Needs review] ${item.notes}`.trim() : normalizeText(item.notes),
          isActive: item.isActive,
          needsReview: item.needsReview,
        }),
      ),
    );

    const firstNeedsReviewMedicationId =
      created.find((item) => item.needsReview)?.id ?? null;

    await this.logAudit(context, {
      action: 'import_medications',
      resourceType: 'medication',
      profileId: dto.profileId,
      metadata: {
        imported: created.length,
        skippedDuplicates: rows.length - created.length,
      },
    });

    return {
      imported: created.length,
      skippedDuplicates: rows.length - created.length,
      firstNeedsReviewMedicationId,
    };
  }

  async updateMedicationStatus(ownerId: string, medicationId: string, dto: UpdateMedicationStatusDto, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    medication.isActive = dto.isActive;
    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireAccessibleMedication(ownerId, saved.id);

    await this.logAudit(context, {
      action: dto.isActive ? 'activate_medication' : 'deactivate_medication',
      resourceType: 'medication',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        name: hydrated.name,
      },
    });

    return mapMedicationEntity(hydrated);
  }

  async deleteMedication(ownerId: string, medicationId: string, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    await this.medicationRepository.softDelete(medication.id);

    await this.logAudit(context, {
      action: 'delete_medication',
      resourceType: 'medication',
      resourceId: medication.id,
      profileId: medication.profileId,
      metadata: {
        name: medication.name,
      },
    });

    return { message: 'Medication deleted successfully.' };
  }

  async getTodayDoseCount(ownerId: string, medicationId: string, query: TodayDoseQueryDto, context: MedicationAuditContext) {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);
    const scheduledDate = resolveDoseDay(query.date);

    const count = await this.medicationDoseRepository.count({
      where: {
        medicationId: medication.id,
        scheduledDate,
        taken: true,
      },
    });

    await this.logAudit(context, {
      action: 'view_today_dose_count',
      resourceType: 'dose',
      resourceId: medication.id,
      profileId: medication.profileId,
      metadata: { count, scheduledDate },
    });

    return { count };
  }

  async getTodayDoses(ownerId: string, medicationId: string, query: TodayDoseQueryDto, context: MedicationAuditContext) {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);
    const scheduledDate = resolveDoseDay(query.date);

    const doses = await this.medicationDoseRepository.find({
      where: {
        medicationId: medication.id,
        scheduledDate,
        taken: true,
      },
      order: {
        takenAt: 'ASC',
      },
    });

    await this.logAudit(context, {
      action: 'view_today_doses',
      resourceType: 'dose',
      resourceId: medication.id,
      profileId: medication.profileId,
      metadata: { count: doses.length, scheduledDate },
    });

    return {
      doses: doses.map((dose) => ({
        id: dose.id,
        takenAt: dose.takenAt?.toISOString() ?? null,
        notes: dose.notes,
      })),
    };
  }

  async searchMedicationNames(rawQuery: string) {
    const query = rawQuery.trim().replace(/\s+/g, ' ');
    if (query.length < 1) return { suggestions: [] };

    try {
      const rxNormUrl = `https://rxnav.nlm.nih.gov/REST/drugs.json?name=${encodeURIComponent(query)}`;
      const rxNormResponse = await fetch(rxNormUrl, {
        headers: { 'User-Agent': 'Welluna/1.0' },
        signal: AbortSignal.timeout(5000),
        cache: 'no-store',
      });
      if (rxNormResponse.ok) {
        const body = (await rxNormResponse.json()) as RxNormDrugsResponse;
        const rxNormSuggestions = collectMedicationSuggestions(
          (body.drugGroup?.conceptGroup ?? []).flatMap((group) =>
            (group.conceptProperties ?? []).map((item) => cleanMedicationSuggestionName(item.name)),
          ),
        );
        if (rxNormSuggestions.length > 0) {
          return { suggestions: rxNormSuggestions };
        }
      }
    } catch {
      // Fall back to OpenFDA below. Local entry still works if both services are unavailable.
    }

    const fetchResults = async (field: 'brand_name' | 'generic_name') => {
      try {
        const search = `${field}:${query}*`;
        const url = `https://api.fda.gov/drug/ndc.json?search=${encodeURIComponent(search)}&limit=8`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'Welluna/1.0' },
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (!response.ok) return [];
        const body = (await response.json()) as { results?: OpenFdaNdcResult[] };
        return Array.isArray(body.results) ? body.results : [];
      } catch {
        return [];
      }
    };

    const [brandResults, genericResults] = await Promise.all([
      fetchResults('brand_name'),
      fetchResults('generic_name'),
    ]);
    const suggestions = collectMedicationSuggestions([...brandResults, ...genericResults].map(formatMedicationSuggestion));

    return { suggestions };
  }

  async getMedicationDetails(rawName: string): Promise<{ uses: string; sideEffects: string } | null> {
    const name = rawName.trim().replace(/\s*\([^)]*\)\s*$/, '').replace(/["\\]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!name) return null;

    const exactName = name.replace(/:/g, ' ');
    const searches = [
      `openfda.brand_name:"${exactName}"`,
      `openfda.generic_name:"${exactName}"`,
    ];

    for (const search of searches) {
      try {
        const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(search)}&limit=1`;
        const response = await fetch(url, {
          headers: { 'User-Agent': 'Welluna/1.0' },
          signal: AbortSignal.timeout(5000),
          cache: 'no-store',
        });
        if (!response.ok) continue;

        const body = (await response.json()) as { results?: OpenFdaLabelResult[] };
        const result = body.results?.[0];
        if (!result) continue;

        const uses = readFdaLabelText(result.indications_and_usage);
        const sideEffects = readFdaLabelText(result.warnings_and_cautions) || readFdaLabelText(result.adverse_reactions);
        if (uses || sideEffects) return { uses, sideEffects };
      } catch {
        // OpenFDA is optional; callers retain manual entry when it is unavailable.
      }
    }

    return null;
  }

  async getDoseHistory(ownerId: string, profileId: string, startDate: string, endDate: string, context: MedicationAuditContext) {
    await this.profilesService.requireAccessibleProfileEntity(ownerId, profileId);

    const start = resolveDoseDay(startDate);
    const end = resolveDoseDay(endDate);
    if (start > end) {
      throw new BadRequestException('Dose history date range is invalid.');
    }

    const rows = await this.medicationDoseRepository
      .createQueryBuilder('dose')
      .select(['dose.id', 'dose.medicationId', 'dose.profileId', 'dose.scheduledDate', 'dose.taken', 'dose.skipReason', 'dose.takenAt'])
      .where('dose.profileId = :profileId', { profileId })
      .andWhere('dose.scheduledDate >= :start', { start })
      .andWhere('dose.scheduledDate <= :end', { end })
      .orderBy('dose.scheduledDate', 'DESC')
      .addOrderBy('dose.takenAt', 'ASC')
      .getMany();

    await this.logAudit(context, {
      action: 'view_medication_dose_history',
      resourceType: 'dose',
      profileId,
      metadata: { startDate: start, endDate: end, count: rows.length },
    });

    return {
      doses: rows.map((dose) => ({
        id: dose.id,
        medicationId: dose.medicationId,
        profileId: dose.profileId,
        scheduledDate: dose.scheduledDate,
        taken: dose.taken,
        skipReason: dose.skipReason,
        takenAt: dose.takenAt?.toISOString() ?? null,
      })),
    };
  }

  async checkInteractions(
    ownerId: string,
    medications: Array<{ id?: string; name?: string }>,
    context: MedicationAuditContext,
  ): Promise<{ interactions: InteractionWarning[] }> {
    const requested = medications
      .slice(0, 8)
      .map((medication) => ({
        id: medication.id?.trim() ?? '',
        name: medication.name?.trim() ?? '',
      }))
      .filter((medication) => medication.id && medication.name);

    if (requested.length < 2) {
      return { interactions: [] };
    }

    const owned = await this.medicationRepository.find({
      where: requested.map((medication) => ({ id: medication.id, deletedAt: IsNull(), profile: { ownerId } })),
      relations: { profile: true },
      select: { id: true, name: true, profileId: true },
    });
    const ownedById = new Map(owned.map((medication) => [medication.id, medication]));
    const list = requested.filter((medication) => ownedById.has(medication.id));
    const warnings: InteractionWarning[] = [];
    const seenPairs = new Set<string>();

    for (const medication of list) {
      const interactionText = await this.fetchOpenFdaInteractionText(medication.name);
      if (!interactionText) continue;

      const lower = interactionText.toLowerCase();
      for (const other of list) {
        if (other.id === medication.id || !nameAppearsInText(lower, other.name)) continue;
        const key = pairKey(medication.id, other.id);
        if (seenPairs.has(key)) continue;
        seenPairs.add(key);

        const [first, second] =
          medication.name.localeCompare(other.name, undefined, { sensitivity: 'base' }) <= 0
            ? [medication, other]
            : [other, medication];

        warnings.push({
          medication1: first.name,
          medication2: second.name,
          medication1Id: first.id,
          medication2Id: second.id,
          severity: classifySeverity(interactionText),
          description: interactionText,
          source: 'OpenFDA',
        });
      }
    }

    await this.logAudit(context, {
      action: 'check_medication_interactions',
      resourceType: 'medication',
      metadata: { checkedCount: list.length, warningCount: warnings.length },
    });

    return { interactions: warnings };
  }

  async recordDose(ownerId: string, medicationId: string, dto: RecordMedicationDoseDto, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    const takenAt = resolveDoseDate(dto.takenAt);

    const dose = await this.medicationDoseRepository.save(
      this.medicationDoseRepository.create({
        medicationId: medication.id,
        profileId: medication.profileId,
        scheduledDate: takenAt.toISOString().slice(0, 10),
        taken: true,
        skipped: false,
        notes: normalizeText(dto.notes),
        takenAt,
        loggedById: context.userId,
      }),
    );

    await this.logAudit(context, {
      action: 'log_dose',
      resourceType: 'dose',
      resourceId: dose.id,
      profileId: medication.profileId,
      metadata: {
        medicationId: medication.id,
        takenAt: dose.takenAt?.toISOString() ?? null,
      },
    });

    return {
      doseId: dose.id,
      takenAt: dose.takenAt?.toISOString() ?? null,
    };
  }

  async undoDose(ownerId: string, medicationId: string, doseId: string, context: MedicationAuditContext) {
    const medication = await this.requireWritableMedication(ownerId, medicationId);
    const dose = await this.medicationDoseRepository.findOne({
      where: {
        id: doseId,
        medicationId: medication.id,
        profileId: medication.profileId,
      },
    });

    if (!dose) {
      throw new NotFoundException('Dose not found.');
    }

    await this.medicationDoseRepository.delete(dose.id);

    await this.logAudit(context, {
      action: 'undo_dose',
      resourceType: 'dose',
      resourceId: dose.id,
      profileId: medication.profileId,
      metadata: {
        medicationId: medication.id,
      },
    });

    return { message: 'Dose removed successfully.' };
  }

  private async requireAccessibleMedication(ownerId: string, medicationId: string) {
    const medication = await this.medicationRepository.findOne({
      where: {
        id: medicationId,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
      },
    });

    if (!medication) {
      throw new NotFoundException('Medication not found.');
    }

    await this.profilesService.requireAccessibleProfileEntity(ownerId, medication.profileId);
    return medication;
  }

  private async requireWritableMedication(ownerId: string, medicationId: string) {
    const medication = await this.requireAccessibleMedication(ownerId, medicationId);
    await this.profilesService.requireWritableProfileEntity(ownerId, medication.profileId);
    return medication;
  }

  private async fetchOpenFdaInteractionText(drugName: string) {
    const clean = drugName.trim();
    if (!clean) return '';

    const candidates = [
      `openfda.brand_name:${clean}*`,
      `openfda.generic_name:${clean}*`,
    ];
    const firstWord = clean.split(/\s+/)[0];
    if (firstWord && firstWord !== clean && firstWord.length > 2) {
      candidates.push(`openfda.brand_name:${firstWord}*`, `openfda.generic_name:${firstWord}*`);
    }

    for (const query of candidates) {
      try {
        const url = `https://api.fda.gov/drug/label.json?search=${encodeURIComponent(query)}&limit=1`;
        const response = await fetch(url, { cache: 'no-store' });
        if (!response.ok) continue;
        const data = (await response.json()) as { results?: Array<{ drug_interactions?: string[] | string }> };
        const text = extractInteractionText(data.results?.[0]);
        if (text) return text;
      } catch {
        return '';
      }
    }

    return '';
  }

  private async logAudit(
    context: MedicationAuditContext,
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
        userName: context.userEmail,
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
