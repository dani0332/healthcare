import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomBytes } from 'crypto';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { MedicationScheduleService } from '../medication-schedule/medication-schedule.service';
import { EmailService } from '../notifications/email.service';
import { S3StorageService } from '../storage/storage.service';
import { MAX_ADDITIONAL_EMERGENCY_CONTACTS, ProfilesService } from '../profiles/profiles.service';
import { DocumentCategory } from '../shared/enums/domain.enums';
import { QrVisibilityEntity } from './entities/qr-visibility.entity';
import { describeDeviceFromUserAgent } from './qr-device';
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

/** The same rule the profile form saves by: a name is required, everything else is kept. */
function normalizeEmergencyContacts(contacts: UpdateQrSettingsDto['emergencyContacts']) {
  return (contacts ?? [])
    .map((contact) => ({
      name: normalizeText(contact.name),
      phone: normalizeText(contact.phone) ?? '',
      relationship: normalizeText(contact.relationship),
      showOnTag: contact.showOnTag !== false,
    }))
    .filter((contact): contact is { name: string; phone: string; relationship: string | null; showOnTag: boolean } =>
      Boolean(contact.name),
    )
    .slice(0, MAX_ADDITIONAL_EMERGENCY_CONTACTS);
}

/**
 * Minimum gap between LunaTag access emails for one tag. The cap exists so a leaked or
 * widely-shared link cannot inbox-bomb the owner; it is not deduplication, which is a separate
 * deferred piece of work keyed on the accessing source rather than on the tag.
 */
function resolveAccessNotificationCooldownMs() {
  const value = Number(process.env.QR_ACCESS_NOTIFICATION_COOLDOWN_MS);
  return Number.isFinite(value) && value >= 0 ? value : 5 * 60_000;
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
  private readonly logger = new Logger(QrService.name);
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
    private readonly emailService: EmailService,
    private readonly medicationScheduleService: MedicationScheduleService,
    private readonly storageService: S3StorageService,
  ) {}

  async getVisibility(ownerId: string, profileId: string, context: QrAuditContext): Promise<QrVisibilityResponse> {
    await this.profilesService.requireProfilePermission(ownerId, profileId, 'qr.view');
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
    await this.profilesService.requireProfilePermission(ownerId, profileId, 'qr.edit');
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
    const profile = await this.profilesService.requireProfilePermission(ownerId, profileId, 'qr.edit');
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
    await this.profilesService.requireProfilePermission(ownerId, profileId, 'qr.edit');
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
    const profile = await this.profilesService.requireProfilePermission(ownerId, profileId, 'qr.view');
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
      profile: mapQrProfileSnapshot(profile, this.storageService),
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

    await this.notifyOwnerOfAccess(visibility, profile, context);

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

  /**
   * Emails the profile owner that their public LunaTag link was opened.
   *
   * **Never throws.** A first responder standing over a patient must get the medical card even
   * if SendGrid is down, so every failure here is logged and swallowed — the notification is
   * strictly secondary to serving the page.
   *
   * The rate cap is applied as a conditional UPDATE rather than a read-then-write: two people
   * opening the same tag in the same instant would both pass a read check and both send. Here
   * the database decides, and only the request whose UPDATE actually touched a row goes on to
   * send.
   *
   * Claiming the window before sending means a failed send would otherwise suppress the *next*
   * access for the whole cooldown — a mail-provider blip silently costing the owner the one
   * notification that mattered. So a failure hands the window back by restoring the previous
   * timestamp, and the next open retries immediately. The claim closes the race; the rollback
   * keeps the claim from being charged for work that never happened.
   */
  private async notifyOwnerOfAccess(visibility: QrVisibilityEntity, profile: CareProfileEntity, context: QrAuditContext) {
    try {
      const cooldownMs = resolveAccessNotificationCooldownMs();
      const cutoff = new Date(Date.now() - cooldownMs);
      const previousNotifiedAt = visibility.accessNotifiedAt ?? null;
      const claimedAt = new Date();

      const claim = await this.qrRepository
        .createQueryBuilder()
        .update(QrVisibilityEntity)
        .set({ accessNotifiedAt: claimedAt })
        .where('id = :id', { id: visibility.id })
        .andWhere('(access_notified_at IS NULL OR access_notified_at < :cutoff)', { cutoff })
        .execute();

      if (!claim.affected) {
        return;
      }

      try {
        const owner = await this.profileRepository
          .createQueryBuilder('profile')
          .innerJoinAndSelect('profile.owner', 'owner')
          .where('profile.id = :profileId', { profileId: profile.id })
          .getOne();

        const ownerEmail = owner?.owner?.email?.trim();
        if (!ownerEmail) {
          // Not released: there is no address for a retry to reach, and holding the window
          // keeps this warning to once per cooldown instead of once per open.
          this.logger.warn(`LunaTag opened for profile ${profile.id} but the owner has no email address on file.`);
          return;
        }

        const timezone = await this.medicationScheduleService.resolveProfileTimezone(profile.id);

        await this.emailService.sendLunaTagAccessEmail({
          to: ownerEmail,
          recipientName: owner?.owner?.fullName ?? null,
          profileName: profile.fullName.trim() || 'your care profile',
          accessedAtLabel: new Date().toLocaleString('en-US', {
            timeZone: timezone,
            weekday: 'long',
            month: 'long',
            day: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            timeZoneName: 'short',
          }),
          deviceLabel: describeDeviceFromUserAgent(context.userAgent),
          emergencyUrl: publicFrontendUrl(this.env.frontendUrl, emergencyPathForToken(visibility.emergencyToken)),
        });
      } catch (error) {
        // Hand the claimed window back so the next open retries rather than waiting out a
        // cooldown that bought nothing. Guarded on the timestamp this request wrote, so a
        // send that overtakes a later successful one cannot undo it.
        await this.qrRepository
          .createQueryBuilder()
          .update(QrVisibilityEntity)
          .set({ accessNotifiedAt: previousNotifiedAt })
          .where('id = :id', { id: visibility.id })
          .andWhere('access_notified_at = :claimedAt', { claimedAt })
          .execute();

        throw error;
      }
    } catch (error) {
      this.logger.error(`Failed to send LunaTag access email for profile ${profile.id}: ${(error as Error).message}`);
    }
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
