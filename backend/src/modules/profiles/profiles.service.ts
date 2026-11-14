import {
  BadRequestException,
  ForbiddenException,
  forwardRef,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import {
  ALL_PROFILE_PERMISSIONS,
  grantsCircleManagement,
  grantsRecordWrite,
  permissionsForSystemRole,
} from './profile-permissions';
import { resolveMemberRole, resolveMemberRoles } from './profile-role.resolver';
import { ProfileRoleEntity } from './entities/profile-role.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { DocumentEntity } from '../documents/entities/document.entity';
import { SymptomJournalEntryEntity } from '../symptoms/entities/symptom-journal-entry.entity';
import {
  BloodType,
  CareProfileGender,
  CareProfileRelationship,
  CareSituation,
  CircleMemberRole,
  CircleMemberStatus,
} from '../shared/enums/domain.enums';
import { EntitlementsService } from '../entitlements/entitlements.service';
import { S3StorageService } from '../storage/storage.service';
import { CareProfileEntity } from './entities/care-profile.entity';
import { CreateCareProfileDto } from './dto/create-care-profile.dto';
import { UpdateCareProfileDto } from './dto/update-care-profile.dto';
import { CareProfileResponse, ProfileAuditContext } from './types/profiles.types';
import { StorageUploadFile } from '../storage/types';
import { isWritePermission } from './profile-permissions';
import { mapCareProfileEntity } from './profiles.mapper';
import { UsersService } from '../users/users.service';
import { UserMode } from '../users/entities/user.enums';
import { PreventiveCareService } from '../preventive-care/preventive-care.service';

/**
 * How many emergency contacts a profile may hold beyond the first.
 *
 * Shared with the QR module, which writes the same column from the LunaTag page, and
 * surfaced in the profile form so the cap is visible before it bites.
 */
export const MAX_ADDITIONAL_EMERGENCY_CONTACTS = 10;

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function normalizeArray(values: string[] | undefined | null) {
  return Array.from(
    new Set(
      (values ?? [])
        .map((value) => value.trim())
        .filter((value) => value.length > 0),
    ),
  );
}

/**
 * Turns a resolved permission set into the shape the rest of the service already uses.
 *
 * `canEdit` and `canManageCircle` used to be a role-name lookup. They are now questions
 * asked of the matrix, which is what lets a custom role — "may update appointments, may
 * only read documents, no billing at all" — mean something to the thirteen modules that
 * call these helpers without any of them changing.
 */
function profileAccessFromPermissions(role: CircleMemberRole, permissions: string[]) {
  return {
    role,
    permissions: new Set(permissions),
    canEdit: grantsRecordWrite(permissions),
    canManageCircle: grantsCircleManagement(permissions),
  };
}

/**
 * Emergency contacts, as they are stored.
 *
 * This used to require a name *and* a phone and silently drop anything else, so a contact
 * saved with a name and a relationship vanished on save with nothing said about it -- which
 * is what "clicking Add contact does not add the contact correctly" turned out to be. A
 * contact now needs a name, and keeps every other field that was filled in.
 */
function normalizeEmergencyContacts(contacts: CreateCareProfileDto['additionalEmergencyContacts']) {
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

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
    @InjectRepository(ProfileRoleEntity)
    private readonly profileRoleRepository: Repository<ProfileRoleEntity>,
    @InjectRepository(CareCircleMemberEntity)
    private readonly circleRepository: Repository<CareCircleMemberEntity>,
    @InjectRepository(DocumentEntity)
    private readonly documentRepository: Repository<DocumentEntity>,
    @InjectRepository(SymptomJournalEntryEntity)
    private readonly symptomRepository: Repository<SymptomJournalEntryEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly photoStorage: S3StorageService,
    private readonly entitlementsService: EntitlementsService,
    private readonly usersService: UsersService,
    @Inject(forwardRef(() => PreventiveCareService))
    private readonly preventiveCareService: PreventiveCareService,
    private readonly dataSource: DataSource,
  ) {}

  async listProfiles(ownerId: string, context: ProfileAuditContext, fallbackName?: string | null): Promise<CareProfileResponse[]> {
    const memberships = await this.circleRepository.find({
      where: {
        userId: ownerId,
        status: CircleMemberStatus.ACTIVE,
        inviteAccepted: true,
      },
      select: { profileId: true, role: true, roleId: true },
    });
    const membershipByProfile = new Map(memberships.map((membership) => [membership.profileId, membership]));
    const sharedProfileIds = Array.from(new Set(memberships.map((membership) => membership.profileId)));

    let profiles = await this.profileRepository.find({
      where: [
        { ownerId, deletedAt: IsNull() },
        ...(sharedProfileIds.length > 0 ? [{ id: In(sharedProfileIds), deletedAt: IsNull() }] : []),
      ],
      order: {
        isSelf: 'DESC',
        createdAt: 'DESC',
      },
    });

    if (profiles.length === 0) {
      const recovered = await this.recoverDefaultProfile(ownerId, fallbackName);

      if (recovered) {
        profiles = [recovered];
        await this.preventiveCareService.seedForProfile(recovered.id, recovered.dateOfBirth, recovered.gender);
        await this.logAudit(context, {
          action: 'recover_default_profile',
          resourceType: 'care_profile',
          resourceId: recovered.id,
          profileId: recovered.id,
          metadata: { fullName: recovered.fullName, isSelf: recovered.isSelf },
        });
      } else {
        // Another request created one while this one was waiting on the lock. Read it back
        // rather than returning an empty list.
        profiles = await this.profileRepository.find({
          where: { ownerId, deletedAt: IsNull() },
          order: { isSelf: 'DESC', createdAt: 'DESC' },
        });
      }
    }

    await this.logAudit(context, {
      action: 'list_profiles',
      resourceType: 'care_profile',
      metadata: { count: profiles.length },
    });

    // One query for every shared profile's roles rather than one per profile: the list is
    // the first screen after sign-in and a caregiver can be on a dozen profiles.
    const resolvedRoles = await resolveMemberRoles(this.profileRoleRepository, membershipByProfile);

    return profiles.map((profile) => {
      if (profile.ownerId === ownerId) {
        return mapCareProfileEntity(
          profile,
          this.photoStorage,
          profileAccessFromPermissions(CircleMemberRole.ADMIN, ALL_PROFILE_PERMISSIONS),
        );
      }

      const role = membershipByProfile.get(profile.id)?.role ?? CircleMemberRole.VIEWER;
      const resolved = resolvedRoles.get(profile.id);
      return mapCareProfileEntity(
        profile,
        this.photoStorage,
        profileAccessFromPermissions(role, resolved?.permissions ?? permissionsForSystemRole(String(role))),
      );
    });
  }

  /**
   * Gives an account with no care profile at all one to work with.
   *
   * Returns null when somebody else got there first, which is the whole reason this is not
   * inline. `GET /profiles` is requested by several things at once on the first screen after
   * sign-in, and by a care circle member whose shared profile has not loaded yet; two
   * requests both read zero profiles and both inserted one. The account then owned two
   * identically named profiles it never asked for -- which is how a Duo account with one
   * profile in the switcher was told it had reached its two-profile allowance.
   *
   * A transaction-scoped advisory lock keyed on the account serialises them: the second
   * request waits, re-reads inside the lock, finds the first one's row and creates nothing.
   * `hashtextextended` rather than `hashtext` because the key is a uuid string and a 32-bit
   * hash of those collides often enough to make unrelated accounts wait on each other.
   */
  private async recoverDefaultProfile(ownerId: string, fallbackName?: string | null) {
    const user = await this.usersService.requireById(ownerId);
    const isSelf = user.preferences?.mode !== UserMode.CAREGIVER;
    const recoveredName = fallbackName?.trim() || user.fullName?.trim() || user.email.split('@')[0] || 'Care Profile';

    return this.dataSource.transaction(async (manager) => {
      await manager.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`care_profile_recovery:${ownerId}`]);

      const existing = await manager.getRepository(CareProfileEntity).findOne({
        where: { ownerId, deletedAt: IsNull() },
      });
      if (existing) {
        return null;
      }

      return manager.getRepository(CareProfileEntity).save(
        manager.getRepository(CareProfileEntity).create({
          ownerId,
          fullName: recoveredName,
          isSelf,
          relationship: isSelf ? CareProfileRelationship.SELF : CareProfileRelationship.OTHER,
          gender: CareProfileGender.PREFER_NOT_TO_SAY,
          dateOfBirth: null,
          bloodType: BloodType.UNKNOWN,
          medicalConditions: [],
          allergies: [],
          notes: null,
          zipCode: null,
          careSituation: CareSituation.FAMILY,
          emergencyContactName: null,
          emergencyContactPhone: null,
          emergencyContactRelationship: null,
          preferredHospitalName: null,
          preferredHospitalLocation: null,
          preferredLanguage: null,
          additionalEmergencyContacts: [],
          primaryCareDoctor: null,
          primaryCareDoctorPhone: null,
          insuranceProvider: null,
          insurancePolicyNumber: null,
          pinnedNotes: null,
          photoKey: null,
        }),
      );
    });
  }

  async getProfile(ownerId: string, profileId: string, context: ProfileAuditContext): Promise<CareProfileResponse> {
    const access = await this.requireProfileAccess(ownerId, profileId);
    await this.logAudit(context, {
      action: 'view_profile',
      resourceType: 'care_profile',
      resourceId: access.profile.id,
      profileId: access.profile.id,
    });

    return mapCareProfileEntity(access.profile, this.photoStorage, profileAccessFromPermissions(access.role, [...access.permissions]));
  }

  async createProfile(
    ownerId: string,
    dto: CreateCareProfileDto,
    context: ProfileAuditContext,
  ): Promise<CareProfileResponse> {
    await this.entitlementsService.assertCanCreateProfile(ownerId);

    const fullName = dto.fullName.trim();
    const isSelf = Boolean(dto.isSelf);
    const relationship = isSelf
      ? CareProfileRelationship.SELF
      : dto.relationship ?? CareProfileRelationship.OTHER;

    const profile = this.profileRepository.create({
      ownerId,
      fullName,
      isSelf,
      relationship,
      gender: dto.gender ?? CareProfileGender.PREFER_NOT_TO_SAY,
      dateOfBirth: normalizeText(dto.dateOfBirth),
      bloodType: dto.bloodType ?? BloodType.UNKNOWN,
      medicalConditions: normalizeArray(dto.medicalConditions),
      allergies: normalizeArray(dto.allergies),
      notes: normalizeText(dto.notes),
      zipCode: normalizeText(dto.zipCode),
      careSituation: dto.careSituation ?? CareSituation.FAMILY,
      emergencyContactName: normalizeText(dto.emergencyContactName),
      emergencyContactPhone: normalizeText(dto.emergencyContactPhone),
      emergencyContactRelationship: normalizeText(dto.emergencyContactRelationship),
      preferredHospitalName: normalizeText(dto.preferredHospitalName),
      preferredHospitalLocation: normalizeText(dto.preferredHospitalLocation),
      preferredLanguage: normalizeText(dto.preferredLanguage),
      additionalEmergencyContacts: normalizeEmergencyContacts(dto.additionalEmergencyContacts),
      primaryCareDoctor: normalizeText(dto.primaryCareDoctor),
      primaryCareDoctorPhone: normalizeText(dto.primaryCareDoctorPhone),
      insuranceProvider: normalizeText(dto.insuranceProvider),
      insurancePolicyNumber: normalizeText(dto.insurancePolicyNumber),
      pinnedNotes: normalizeText(dto.pinnedNotes),
      photoKey: null,
    });

    const saved = await this.profileRepository.save(profile);
    await this.preventiveCareService.seedForProfile(saved.id, saved.dateOfBirth, saved.gender);

    await this.logAudit(context, {
      action: 'create_profile',
      resourceType: 'care_profile',
      resourceId: saved.id,
      profileId: saved.id,
      metadata: { fullName: saved.fullName },
    });

    return mapCareProfileEntity(saved, this.photoStorage);
  }

  async updateProfile(
    ownerId: string,
    profileId: string,
    dto: UpdateCareProfileDto,
    context: ProfileAuditContext,
  ): Promise<CareProfileResponse> {
    const profile = await this.requireProfilePermission(ownerId, profileId, 'profile.edit');

    if (dto.fullName !== undefined) {
      const fullName = dto.fullName.trim();
      if (!fullName) {
        throw new BadRequestException('Please enter a full name.');
      }
      profile.fullName = fullName;
    }

    if (dto.isSelf !== undefined) {
      profile.isSelf = dto.isSelf;
      if (!dto.relationship) {
        profile.relationship = dto.isSelf ? CareProfileRelationship.SELF : CareProfileRelationship.OTHER;
      }
    }

    if (dto.relationship !== undefined) {
      profile.relationship = dto.relationship;
    }

    if (dto.gender !== undefined) {
      profile.gender = dto.gender;
    }

    if (dto.dateOfBirth !== undefined) {
      profile.dateOfBirth = normalizeText(dto.dateOfBirth);
    }

    if (dto.bloodType !== undefined) {
      profile.bloodType = dto.bloodType;
    }

    if (dto.medicalConditions !== undefined) {
      profile.medicalConditions = normalizeArray(dto.medicalConditions);
    }

    if (dto.allergies !== undefined) {
      profile.allergies = normalizeArray(dto.allergies);
    }

    if (dto.notes !== undefined) {
      profile.notes = normalizeText(dto.notes);
    }

    if (dto.zipCode !== undefined) {
      profile.zipCode = normalizeText(dto.zipCode);
    }

    if (dto.careSituation !== undefined) {
      profile.careSituation = dto.careSituation;
    }

    if (dto.emergencyContactName !== undefined) {
      profile.emergencyContactName = normalizeText(dto.emergencyContactName);
    }

    if (dto.emergencyContactPhone !== undefined) {
      profile.emergencyContactPhone = normalizeText(dto.emergencyContactPhone);
    }

    if (dto.emergencyContactRelationship !== undefined) {
      profile.emergencyContactRelationship = normalizeText(dto.emergencyContactRelationship);
    }

    if (dto.preferredHospitalName !== undefined) {
      profile.preferredHospitalName = normalizeText(dto.preferredHospitalName);
    }

    if (dto.preferredHospitalLocation !== undefined) {
      profile.preferredHospitalLocation = normalizeText(dto.preferredHospitalLocation);
    }

    if (dto.preferredLanguage !== undefined) {
      profile.preferredLanguage = normalizeText(dto.preferredLanguage);
    }

    if (dto.additionalEmergencyContacts !== undefined) {
      profile.additionalEmergencyContacts = normalizeEmergencyContacts(dto.additionalEmergencyContacts);
    }

    if (dto.primaryCareDoctor !== undefined) {
      profile.primaryCareDoctor = normalizeText(dto.primaryCareDoctor);
    }

    if (dto.primaryCareDoctorPhone !== undefined) {
      profile.primaryCareDoctorPhone = normalizeText(dto.primaryCareDoctorPhone);
    }

    if (dto.insuranceProvider !== undefined) {
      profile.insuranceProvider = normalizeText(dto.insuranceProvider);
    }

    if (dto.insurancePolicyNumber !== undefined) {
      profile.insurancePolicyNumber = normalizeText(dto.insurancePolicyNumber);
    }

    if (dto.pinnedNotes !== undefined) {
      profile.pinnedNotes = normalizeText(dto.pinnedNotes);
    }

    const saved = await this.profileRepository.save(profile);
    if (dto.dateOfBirth !== undefined || dto.gender !== undefined) {
      await this.preventiveCareService.seedForProfile(saved.id, saved.dateOfBirth, saved.gender);
    }

    await this.logAudit(context, {
      action: 'update_profile',
      resourceType: 'care_profile',
      resourceId: saved.id,
      profileId: saved.id,
      metadata: { fullName: saved.fullName },
    });

    const access = await this.getProfileAccess(ownerId, saved.id);
    return mapCareProfileEntity(saved, this.photoStorage, profileAccessFromPermissions(access.role, [...access.permissions]));
  }

  async deleteProfile(ownerId: string, profileId: string, context: ProfileAuditContext) {
    const profile = await this.requireOwnedProfile(ownerId, profileId);
    const deletedProfileId = profile.id;
    const deletedProfileName = profile.fullName;

    const [documents, symptoms] = await Promise.all([
      this.documentRepository.find({ where: { profileId }, withDeleted: true }),
      this.symptomRepository.find({ where: { profileId }, withDeleted: true }),
    ]);
    const objectKeys = Array.from(new Set([
      profile.photoKey,
      ...documents.map((document) => document.filePath),
      ...symptoms.map((symptom) => symptom.photoKey),
    ].filter((key): key is string => Boolean(key?.trim()))));

    await Promise.all(objectKeys.map((key) => this.photoStorage.destroyRawFile(key)));
    await this.profileRepository.softDelete(profile.id);

    await this.logAudit(context, {
      action: 'delete_profile',
      resourceType: 'care_profile',
      resourceId: deletedProfileId,
      metadata: {
        fullName: deletedProfileName,
        deletedStorageObjects: objectKeys.length,
      },
    });

    return { message: 'Care profile deleted successfully.' };
  }

  async uploadProfilePhoto(
    ownerId: string,
    profileId: string,
    file: StorageUploadFile,
    context: ProfileAuditContext,
  ): Promise<CareProfileResponse> {
    const profile = await this.requireOwnedProfile(ownerId, profileId);

    if (profile.photoKey) {
      await this.photoStorage.destroyImage(profile.photoKey);
    }

    const result = await this.photoStorage.uploadImage(
      file,
      `${ownerId}/${profileId}`,
      `avatar-${profileId}`,
    );

    profile.photoKey = result.publicId;
    const saved = await this.profileRepository.save(profile);

    await this.logAudit(context, {
      action: 'upload_profile_photo',
      resourceType: 'care_profile',
      resourceId: saved.id,
      profileId: saved.id,
      metadata: { bytes: result.bytes, width: result.width, height: result.height },
    });

    return mapCareProfileEntity(saved, this.photoStorage);
  }

  async deleteProfilePhoto(ownerId: string, profileId: string, context: ProfileAuditContext): Promise<CareProfileResponse> {
    const profile = await this.requireOwnedProfile(ownerId, profileId);

    if (profile.photoKey) {
      await this.photoStorage.destroyImage(profile.photoKey);
    }

    profile.photoKey = null;
    const saved = await this.profileRepository.save(profile);

    await this.logAudit(context, {
      action: 'delete_profile_photo',
      resourceType: 'care_profile',
      resourceId: saved.id,
      profileId: saved.id,
    });

    return mapCareProfileEntity(saved, this.photoStorage);
  }

  async requireOwnedProfileEntity(ownerId: string, profileId: string) {
    return this.requireOwnedProfile(ownerId, profileId);
  }

  async requireAccessibleProfileEntity(userId: string, profileId: string) {
    const access = await this.requireProfileAccess(userId, profileId);
    return access.profile;
  }

  /**
   * The fine-grained gate: the profile, provided this user holds `permission` on it.
   *
   * Every module reaches access control through here rather than asking what role somebody
   * has, which is what lets a custom role — "may update appointments, may only read
   * documents, no billing at all" — mean something without the modules changing.
   */
  async requireProfilePermission(userId: string, profileId: string, permission: string) {
    const access = await this.requireProfileAccess(userId, profileId);

    if (!access.permissions.has(permission)) {
      // Deliberately not naming the permission key: the person on the other end of this is
      // a caregiver, not an engineer, and the key means nothing to them.
      throw new ForbiddenException('Your access to this care profile does not allow that.');
    }

    return access.profile;
  }

  async requireWritableProfileEntity(userId: string, profileId: string) {
    const access = await this.requireProfileAccess(userId, profileId);
    if (!access.canEdit) {
      throw new ForbiddenException('Your care circle role is view-only. Ask the profile owner for editor access to make changes.');
    }
    return access.profile;
  }

  async getProfileAccess(userId: string, profileId: string) {
    return this.requireProfileAccess(userId, profileId);
  }

  private async requireAccessibleProfile(userId: string, profileId: string) {
    const access = await this.requireProfileAccess(userId, profileId);
    return access.profile;
  }

  /**
   * An archived profile is readable and nothing more.
   *
   * Applied here rather than at each write because here is the one place every module asks
   * about access. Medications, documents, vitals, appointments, the circle — all of them
   * reach their guard through `requireProfileAccess`, so stripping the write permissions
   * once makes the whole record read-only without thirty call sites learning what
   * "archived" means, and without the next module to be written having to remember.
   *
   * Reads are deliberately untouched. The point of archiving rather than deleting is that
   * the family keeps everything: they can open it, read it, and print it.
   */
  private applyArchiveLock<T extends { profile: CareProfileEntity; permissions: Set<string>; canEdit: boolean; canManageCircle: boolean }>(
    access: T,
  ): T {
    if (!access.profile.archivedAt) {
      return access;
    }

    return {
      ...access,
      permissions: new Set([...access.permissions].filter((permission) => !isWritePermission(permission))),
      canEdit: false,
      canManageCircle: false,
    };
  }

  private async requireProfileAccess(userId: string, profileId: string) {
    const profile = await this.profileRepository.findOne({
      where: { id: profileId, deletedAt: IsNull() },
    });

    if (!profile) {
      throw new NotFoundException('Care profile not found.');
    }

    if (profile.ownerId === userId) {
      return this.applyArchiveLock({
        profile,
        role: CircleMemberRole.ADMIN,
        isOwner: true,
        permissions: new Set<string>(ALL_PROFILE_PERMISSIONS),
        canEdit: true,
        canManageCircle: true,
      });
    }

    const membership = await this.circleRepository.findOne({
      where: {
        profileId,
        userId,
        // `ACTIVE` only, which is what already excludes a paused member: a pause removes
        // access and keeps the record, so it must not read as membership here.
        status: CircleMemberStatus.ACTIVE,
        inviteAccepted: true,
      },
      select: { id: true, role: true, roleId: true },
    });

    if (!membership) {
      throw new NotFoundException('Care profile not found.');
    }

    const resolved = await resolveMemberRole(this.profileRoleRepository, profileId, membership);

    return this.applyArchiveLock({
      profile,
      isOwner: false,
      roleSlug: resolved.slug,
      roleName: resolved.name,
      ...profileAccessFromPermissions(membership.role, resolved.permissions),
    });
  }

  private async requireOwnedProfile(ownerId: string, profileId: string) {
    const profile = await this.profileRepository.findOne({
      where: { id: profileId, ownerId, deletedAt: IsNull() },
    });

    if (!profile) {
      throw new NotFoundException('Care profile not found.');
    }

    return profile;
  }

  private async logAudit(
    context: ProfileAuditContext,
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
