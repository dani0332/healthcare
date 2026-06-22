import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareProfileGender, CareProfileRelationship, CareSituation, BloodType } from '../shared/enums/domain.enums';
import { S3StorageService } from '../storage/storage.service';
import { CareProfileEntity } from './entities/care-profile.entity';
import { CreateCareProfileDto } from './dto/create-care-profile.dto';
import { UpdateCareProfileDto } from './dto/update-care-profile.dto';
import { CareProfileResponse, ProfileAuditContext } from './types/profiles.types';
import { StorageUploadFile } from '../storage/types';
import { mapCareProfileEntity } from './profiles.mapper';
import { UsersService } from '../users/users.service';
import { UserMode } from '../users/entities/user.enums';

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

@Injectable()
export class ProfilesService {
  constructor(
    @InjectRepository(CareProfileEntity)
    private readonly profileRepository: Repository<CareProfileEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    private readonly photoStorage: S3StorageService,
    private readonly usersService: UsersService,
  ) {}

  async listProfiles(ownerId: string, context: ProfileAuditContext, fallbackName?: string | null): Promise<CareProfileResponse[]> {
    let profiles = await this.profileRepository.find({
      where: { ownerId, deletedAt: IsNull() },
      order: {
        isSelf: 'DESC',
        createdAt: 'DESC',
      },
    });

    if (profiles.length === 0) {
      const user = await this.usersService.requireById(ownerId);
      const isSelf = user.preferences?.mode !== UserMode.CAREGIVER;
      const recoveredName = fallbackName?.trim() || user.fullName?.trim() || user.email.split('@')[0] || 'Care Profile';
      const recovered = await this.profileRepository.save(this.profileRepository.create({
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
        primaryCareDoctor: null,
        primaryCareDoctorPhone: null,
        insuranceProvider: null,
        insurancePolicyNumber: null,
        pinnedNotes: null,
        photoKey: null,
      }));
      profiles = [recovered];
      await this.logAudit(context, {
        action: 'recover_default_profile',
        resourceType: 'care_profile',
        resourceId: recovered.id,
        profileId: recovered.id,
        metadata: { fullName: recovered.fullName, isSelf: recovered.isSelf },
      });
    }

    await this.logAudit(context, {
      action: 'list_profiles',
      resourceType: 'care_profile',
      metadata: { count: profiles.length },
    });

    return profiles.map((profile) => mapCareProfileEntity(profile, this.photoStorage));
  }

  async getProfile(ownerId: string, profileId: string, context: ProfileAuditContext): Promise<CareProfileResponse> {
    const profile = await this.requireOwnedProfile(ownerId, profileId);
    await this.logAudit(context, {
      action: 'view_profile',
      resourceType: 'care_profile',
      resourceId: profile.id,
      profileId: profile.id,
    });

    return mapCareProfileEntity(profile, this.photoStorage);
  }

  async createProfile(
    ownerId: string,
    dto: CreateCareProfileDto,
    context: ProfileAuditContext,
  ): Promise<CareProfileResponse> {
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
      primaryCareDoctor: normalizeText(dto.primaryCareDoctor),
      primaryCareDoctorPhone: normalizeText(dto.primaryCareDoctorPhone),
      insuranceProvider: normalizeText(dto.insuranceProvider),
      insurancePolicyNumber: normalizeText(dto.insurancePolicyNumber),
      pinnedNotes: normalizeText(dto.pinnedNotes),
      photoKey: null,
    });

    const saved = await this.profileRepository.save(profile);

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
    const profile = await this.requireOwnedProfile(ownerId, profileId);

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

    await this.logAudit(context, {
      action: 'update_profile',
      resourceType: 'care_profile',
      resourceId: saved.id,
      profileId: saved.id,
      metadata: { fullName: saved.fullName },
    });

    return mapCareProfileEntity(saved, this.photoStorage);
  }

  async deleteProfile(ownerId: string, profileId: string, context: ProfileAuditContext) {
    const profile = await this.requireOwnedProfile(ownerId, profileId);

    if (profile.photoKey) {
      await this.photoStorage.destroyImage(profile.photoKey);
    }

    await this.profileRepository.softDelete(profile.id);

    await this.logAudit(context, {
      action: 'delete_profile',
      resourceType: 'care_profile',
      resourceId: profile.id,
      profileId: profile.id,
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

  private async requireOwnedProfile(ownerId: string, profileId: string) {
    const profile = await this.profileRepository.findOne({
      where: { id: profileId, ownerId },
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
