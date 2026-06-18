import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesService } from '../profiles/profiles.service';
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
  ) {}

  async listMedications(ownerId: string, query: ListMedicationsQueryDto, context: MedicationAuditContext) {
    const builder = this.medicationRepository
      .createQueryBuilder('medication')
      .leftJoinAndSelect('medication.profile', 'profile')
      .where('profile.ownerId = :ownerId', { ownerId })
      .andWhere('medication.deletedAt IS NULL');

    if (query.profileId) {
      builder.andWhere('medication.profileId = :profileId', { profileId: query.profileId });
    }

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

    return medications.map((medication) => mapMedicationEntity(medication));
  }

  async getMedication(ownerId: string, medicationId: string, context: MedicationAuditContext) {
    const medication = await this.requireOwnedMedication(ownerId, medicationId);

    await this.logAudit(context, {
      action: 'view_medication',
      resourceType: 'medication',
      resourceId: medication.id,
      profileId: medication.profileId,
    });

    return mapMedicationEntity(medication);
  }

  async createMedication(ownerId: string, dto: CreateMedicationDto, context: MedicationAuditContext) {
    await this.profilesService.requireOwnedProfileEntity(ownerId, dto.profileId);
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
      refillsRemaining: dto.refillsRemaining ?? null,
      uses: normalizeText(dto.uses),
      sideEffects: normalizeText(dto.sideEffects),
      notes: normalizeText(dto.notes),
      isActive: dto.isActive ?? true,
      needsReview: dto.needsReview ?? false,
    });

    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireOwnedMedication(ownerId, saved.id);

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

    return mapMedicationEntity(hydrated);
  }

  async updateMedication(ownerId: string, medicationId: string, dto: UpdateMedicationDto, context: MedicationAuditContext) {
    const medication = await this.requireOwnedMedication(ownerId, medicationId);

    if (dto.profileId && dto.profileId !== medication.profileId) {
      await this.profilesService.requireOwnedProfileEntity(ownerId, dto.profileId);
      medication.profileId = dto.profileId;
    }

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (!name) {
        throw new BadRequestException('Please enter a medication name.');
      }
      medication.name = name;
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

    if (dto.refillsRemaining !== undefined) {
      medication.refillsRemaining = dto.refillsRemaining;
    }

    if (dto.uses !== undefined) {
      medication.uses = normalizeText(dto.uses);
    }

    if (dto.sideEffects !== undefined) {
      medication.sideEffects = normalizeText(dto.sideEffects);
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
    const hydrated = await this.requireOwnedMedication(ownerId, saved.id);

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

    return mapMedicationEntity(hydrated);
  }

  async importMedications(ownerId: string, dto: ImportMedicationsDto, context: MedicationAuditContext) {
    await this.profilesService.requireOwnedProfileEntity(ownerId, dto.profileId);

    const rows = dto.medications
      .map((item) => ({
        profileId: dto.profileId,
        name: normalizeImportField(item.name),
        dosage: normalizeImportField(item.dosage),
        frequency: normalizeImportField(item.frequency),
        prescribingDoctor: normalizeImportField(item.prescribingDoctor),
        pharmacy: normalizeImportField(item.pharmacy),
        refillDate: normalizeImportField(item.refillDate),
        notes: normalizeImportField(item.notes),
        needsReview: item.needsReview ?? false,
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
    const importable = rows.filter((item) => !existingNames.has(item.name.toLowerCase()));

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
          refillsRemaining: null,
          uses: null,
          sideEffects: null,
          notes: item.needsReview ? `[Needs review] ${item.notes}`.trim() : normalizeText(item.notes),
          isActive: true,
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
    const medication = await this.requireOwnedMedication(ownerId, medicationId);
    medication.isActive = dto.isActive;
    const saved = await this.medicationRepository.save(medication);
    const hydrated = await this.requireOwnedMedication(ownerId, saved.id);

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
    const medication = await this.requireOwnedMedication(ownerId, medicationId);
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
    const medication = await this.requireOwnedMedication(ownerId, medicationId);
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
    const medication = await this.requireOwnedMedication(ownerId, medicationId);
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

  async recordDose(ownerId: string, medicationId: string, dto: RecordMedicationDoseDto, context: MedicationAuditContext) {
    const medication = await this.requireOwnedMedication(ownerId, medicationId);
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
    const medication = await this.requireOwnedMedication(ownerId, medicationId);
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

  private async requireOwnedMedication(ownerId: string, medicationId: string) {
    const medication = await this.medicationRepository.findOne({
      where: {
        id: medicationId,
        deletedAt: IsNull(),
        profile: {
          ownerId,
        },
      },
      relations: {
        profile: true,
      },
    });

    if (!medication) {
      throw new NotFoundException('Medication not found.');
    }

    return medication;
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
