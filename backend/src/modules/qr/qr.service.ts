import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { DocumentCategory } from '../shared/enums/domain.enums';
import { QrVisibilityEntity } from './entities/qr-visibility.entity';
import { UpdateQrVisibilityDto } from './dto/update-qr-visibility.dto';
import { UpdateQrSettingsDto } from './dto/update-qr-settings.dto';
import {
  mapQrMedicationSnapshot,
  mapQrProfileSnapshot,
  mapPublicQrMedicationSnapshot,
  mapPublicQrProfileSnapshot,
  mapPublicQrEmergencyPreferences,
  mapQrEmergencyPreferences,
  mapQrVisibility,
  mapQrMedicalDirectives,
  type QrCardResponse,
  type QrEmergencyCardResponse,
  type QrVisibilityResponse,
} from './qr.mapper';
import { QR_VISIBILITY_DEFAULTS } from './qr.constants';

type QrAuditContext = {
  userId: string | null;
  userEmail: string | null;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

function generateEmergencyToken() {
  return randomBytes(32).toString('hex');
}

function normalizeText(value: string | undefined | null) {
  const normalized = value?.trim();
  return normalized ? normalized : null;
}

function normalizeEmergencyContacts(contacts: UpdateQrSettingsDto['emergencyContacts']) {
  return (contacts ?? [])
    .map((contact) => ({
      name: normalizeText(contact.name),
      phone: normalizeText(contact.phone),
      relationship: normalizeText(contact.relationship),
    }))
    .filter((contact): contact is { name: string; phone: string; relationship: string | null } => Boolean(contact.name && contact.phone))
    .slice(0, 5);
}

function emergencyPathForToken(token: string) {
  return `/emergency/${encodeURIComponent(token)}`;
}

function publicFrontendUrl(frontendUrl: string, path: string) {
  const baseUrl =
    frontendUrl
      .split(',')
      .map((candidate) => candidate.trim().replace(/\/+$/, ''))
      .filter(Boolean)[0] ?? '';
  return `${baseUrl}${path}`;
}

@Injectable()
export class QrService {
  private readonly env = getEnvironment();

  constructor(
    @InjectRepository(QrVisibilityEntity)
    private readonly qrRepository: Repository<QrVisibilityEntity>,
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
    @InjectRepository(MedicationEntity)
    private readonly medicationRepository: Repository<MedicationEntity>,
    @InjectRepository(DocumentEntity)
    private readonly documentRepository: Repository<DocumentEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly profilesService: ProfilesService,
  ) {}

  async getVisibility(ownerId: string, profileId: string, context: QrAuditContext): Promise<QrVisibilityResponse> {
    await this.profilesService.requireAccessibleProfileEntity(ownerId, profileId);
    const visibility = await this.ensureVisibility(profileId);

    await this.logAudit(context, {
      action: 'view_qr_visibility',
      resourceType: 'qr_card',
      profileId,
      resourceId: visibility.id,
    });

    return mapQrVisibility(visibility);
  }

  async updateVisibility(ownerId: string, profileId: string, dto: UpdateQrVisibilityDto, context: QrAuditContext): Promise<QrVisibilityResponse> {
    await this.profilesService.requireWritableProfileEntity(ownerId, profileId);
    const visibility = await this.ensureVisibility(profileId);

    visibility.showAge = dto.showAge ?? visibility.showAge;
    visibility.showDateOfBirth = dto.showDateOfBirth ?? visibility.showDateOfBirth;
    visibility.showBloodType = dto.showBloodType ?? visibility.showBloodType;
    visibility.showMedicalConditions = dto.showMedicalConditions ?? visibility.showMedicalConditions;
    visibility.showAllergies = dto.showAllergies ?? visibility.showAllergies;
    visibility.showMedications = dto.showMedications ?? visibility.showMedications;
    visibility.showMedicalDirectives = dto.showMedicalDirectives ?? visibility.showMedicalDirectives;
    visibility.showPrescribingDoctors = dto.showPrescribingDoctors ?? visibility.showPrescribingDoctors;
    visibility.showPharmacy = dto.showPharmacy ?? visibility.showPharmacy;
    visibility.showEmergencyContactName = dto.showEmergencyContactName ?? visibility.showEmergencyContactName;
    visibility.showEmergencyContactPhone = dto.showEmergencyContactPhone ?? visibility.showEmergencyContactPhone;
    visibility.showPrimaryCareDoctor = dto.showPrimaryCareDoctor ?? visibility.showPrimaryCareDoctor;
    visibility.showInsurance = dto.showInsurance ?? visibility.showInsurance;
    visibility.showPinnedNotes = dto.showPinnedNotes ?? visibility.showPinnedNotes;
    visibility.showPreferredHospital = dto.showPreferredHospital ?? visibility.showPreferredHospital;
    visibility.showPreferredLanguage = dto.showPreferredLanguage ?? visibility.showPreferredLanguage;
    visibility.showAdditionalEmergencyContacts = dto.showAdditionalEmergencyContacts ?? visibility.showAdditionalEmergencyContacts;

    const saved = await this.qrRepository.save(visibility);

    await this.logAudit(context, {
      action: 'update_qr_visibility',
      resourceType: 'qr_card',
      profileId,
      resourceId: saved.id,
      metadata: mapQrVisibility(saved),
    });

    return mapQrVisibility(saved);
  }

  async updateSettings(ownerId: string, profileId: string, dto: UpdateQrSettingsDto, context: QrAuditContext) {
    const profile = await this.profilesService.requireWritableProfileEntity(ownerId, profileId);
    const visibility = await this.ensureVisibility(profileId);

    if (dto.preferredHospitalName !== undefined) {
      profile.preferredHospitalName = normalizeText(dto.preferredHospitalName);
    }

    if (dto.preferredHospitalLocation !== undefined) {
      profile.preferredHospitalLocation = normalizeText(dto.preferredHospitalLocation);
    }

    if (dto.language !== undefined) {
      profile.preferredLanguage = normalizeText(dto.language);
    }

    if (dto.emergencyContacts !== undefined) {
      profile.additionalEmergencyContacts = normalizeEmergencyContacts(dto.emergencyContacts);
    }

    const saved = await this.profileRepository.save(profile);
    const preferences = mapQrEmergencyPreferences(saved);

    await this.logAudit(context, {
      action: 'update_qr_emergency_preferences',
      resourceType: 'qr_card',
      profileId,
      resourceId: saved.id,
      metadata: preferences,
    });

    return preferences;
  }

  async regenerateToken(ownerId: string, profileId: string, context: QrAuditContext) {
    await this.profilesService.requireWritableProfileEntity(ownerId, profileId);
    const visibility = await this.ensureVisibility(profileId);
    visibility.emergencyToken = generateEmergencyToken();
    const saved = await this.qrRepository.save(visibility);

    await this.logAudit(context, {
      action: 'regenerate_emergency_token',
      resourceType: 'qr_card',
      profileId,
      resourceId: saved.id,
    });

    return {
      emergency_token: saved.emergencyToken,
      emergency_path: emergencyPathForToken(saved.emergencyToken),
      qr_url: publicFrontendUrl(this.env.frontendUrl, emergencyPathForToken(saved.emergencyToken)),
    };
  }

  async getCard(ownerId: string, profileId: string, context: QrAuditContext): Promise<QrCardResponse> {
    const profile = await this.profilesService.requireAccessibleProfileEntity(ownerId, profileId);
    const visibility = await this.ensureVisibility(profileId);
    const medications = await this.getActiveMedications(profileId);
    const medicalDirectives = await this.getMedicalDirectives(profileId);

    await this.logAudit(context, {
      action: 'view_qr_card',
      resourceType: 'qr_card',
      profileId,
      resourceId: visibility.id,
    });

    const emergencyPath = emergencyPathForToken(visibility.emergencyToken);

    return {
      profile_id: profile.id,
      elder_name: profile.fullName.trim() || 'Care profile',
      emergency_token: visibility.emergencyToken,
      emergency_path: emergencyPath,
      qr_url: publicFrontendUrl(this.env.frontendUrl, emergencyPath),
      last_updated: profile.updatedAt.toISOString(),
      visibility: mapQrVisibility(visibility),
      emergency_preferences: mapQrEmergencyPreferences(profile),
      profile: mapQrProfileSnapshot(profile),
      medications: medications.map((medication) => mapQrMedicationSnapshot(medication)),
      medical_directives: mapQrMedicalDirectives(medicalDirectives),
    };
  }

  async getEmergencyCard(token: string, context: QrAuditContext): Promise<QrEmergencyCardResponse> {
    const trimmedToken = token.trim();
    if (!/^[A-Za-z0-9_-]{32,128}$/.test(trimmedToken)) {
      throw new NotFoundException('Emergency card not found.');
    }

    const visibility = await this.qrRepository.findOne({ where: { emergencyToken: trimmedToken } });
    if (!visibility) {
      throw new NotFoundException('Emergency card not found.');
    }

    const profile = await this.profileRepository.findOne({
      where: {
        id: visibility.profileId,
        deletedAt: IsNull(),
      },
    });

    if (!profile) {
      throw new NotFoundException('Emergency card not found.');
    }

    const medications = await this.getActiveMedications(profile.id);
    const medicalDirectives = visibility.showMedicalDirectives ? await this.getMedicalDirectives(profile.id) : new Set<DocumentCategory>();

    await this.logAudit(context, {
      action: 'view_emergency_card',
      resourceType: 'qr_card',
      profileId: profile.id,
      resourceId: visibility.id,
      metadata: { publicAccess: true },
    });

    return {
      elder_name: profile.fullName.trim() || 'Care profile',
      last_updated: profile.updatedAt.toISOString(),
      visibility: mapQrVisibility(visibility),
      emergency_preferences: mapPublicQrEmergencyPreferences(profile, visibility),
      profile: mapPublicQrProfileSnapshot(profile, visibility),
      medications: visibility.showMedications
        ? medications.map((medication) => mapPublicQrMedicationSnapshot(medication, visibility))
        : [],
      medical_directives: visibility.showMedicalDirectives ? mapQrMedicalDirectives(medicalDirectives) : [],
    };
  }

  private async requireOwnedProfile(ownerId: string, profileId: string) {
    return this.profileRepository.findOne({
      where: {
        id: profileId,
        ownerId,
        deletedAt: IsNull(),
      },
    }).then((profile) => {
      if (!profile) {
        throw new NotFoundException('Care profile not found.');
      }

      return profile;
    });
  }

  private async getActiveMedications(profileId: string) {
    return this.medicationRepository.find({
      where: {
        profileId,
        isActive: true,
        deletedAt: IsNull(),
      },
      order: {
        name: 'ASC',
      },
    });
  }

  private async getMedicalDirectives(profileId: string) {
    const rows = await this.documentRepository
      .createQueryBuilder('document')
      .select('document.category', 'category')
      .where('document.profileId = :profileId', { profileId })
      .andWhere('document.deletedAt IS NULL')
      .andWhere('document.category IN (:...categories)', {
        categories: [
          DocumentCategory.ADVANCED_DIRECTIVE,
          DocumentCategory.DNR,
          DocumentCategory.HEALTHCARE_POA,
          DocumentCategory.POLST_MOLST,
        ],
      })
      .groupBy('document.category')
      .getRawMany<{ category: DocumentCategory }>();

    return new Set(rows.map((row) => row.category));
  }

  private async ensureVisibility(profileId: string) {
    const existing = await this.qrRepository.findOne({ where: { profileId } });
    if (existing) {
      if (!existing.emergencyToken) {
        existing.emergencyToken = generateEmergencyToken();
        return this.qrRepository.save(existing);
      }

      return existing;
    }

    return this.qrRepository.save(
      this.qrRepository.create({
        profileId,
        emergencyToken: generateEmergencyToken(),
        showAge: QR_VISIBILITY_DEFAULTS.showAge,
        showDateOfBirth: QR_VISIBILITY_DEFAULTS.showDateOfBirth,
        showBloodType: QR_VISIBILITY_DEFAULTS.showBloodType,
        showMedicalConditions: QR_VISIBILITY_DEFAULTS.showMedicalConditions,
        showAllergies: QR_VISIBILITY_DEFAULTS.showAllergies,
        showMedications: QR_VISIBILITY_DEFAULTS.showMedications,
        showMedicalDirectives: QR_VISIBILITY_DEFAULTS.showMedicalDirectives,
        showPrescribingDoctors: QR_VISIBILITY_DEFAULTS.showPrescribingDoctors,
        showPharmacy: QR_VISIBILITY_DEFAULTS.showPharmacy,
        showEmergencyContactName: QR_VISIBILITY_DEFAULTS.showEmergencyContactName,
        showEmergencyContactPhone: QR_VISIBILITY_DEFAULTS.showEmergencyContactPhone,
        showPrimaryCareDoctor: QR_VISIBILITY_DEFAULTS.showPrimaryCareDoctor,
        showInsurance: QR_VISIBILITY_DEFAULTS.showInsurance,
        showPinnedNotes: QR_VISIBILITY_DEFAULTS.showPinnedNotes,
        showPreferredHospital: QR_VISIBILITY_DEFAULTS.showPreferredHospital,
        showPreferredLanguage: QR_VISIBILITY_DEFAULTS.showPreferredLanguage,
        showAdditionalEmergencyContacts: QR_VISIBILITY_DEFAULTS.showAdditionalEmergencyContacts,
        preferredHospitalName: null,
        preferredHospitalLocation: null,
        language: null,
        extraEmergencyContacts: [],
        wellWishesEnabled: false,
        publicSlug: null,
        publicPageBio: null,
      }),
    );
  }

  private async logAudit(
    context: QrAuditContext,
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
