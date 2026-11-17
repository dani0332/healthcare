import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { S3StorageService } from '../storage/storage.service';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { mapCareProfileEntity } from '../profiles/profiles.mapper';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { mapUserProfile } from '../users/users.mapper';
import { UsersService } from '../users/users.service';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { CompleteOnboardingDto } from './dto/complete-onboarding.dto';
import { CARE_AUTHORITY_CONSENT_VERSION } from './onboarding.constants';
import { AuditService } from '../audit/audit.service';

const ONBOARDING_DONE_STEP = 'done';

function mergeCompletedSteps(existing: string[] | undefined, additions: string[]) {
  return Array.from(new Set([...(existing ?? []), ...additions]));
}

function isSafeInternalDestination(destination: string | undefined) {
  if (!destination) {
    return false;
  }

  return destination.startsWith('/') && !destination.startsWith('//') && !destination.includes('://');
}

@Injectable()
export class OnboardingService {
  constructor(
    private readonly usersService: UsersService,
    @InjectRepository(CareProfileEntity)
    private readonly profilesRepository: Repository<CareProfileEntity>,
    @InjectRepository(MedicationEntity)
    private readonly medicationsRepository: Repository<MedicationEntity>,
    private readonly storageService: S3StorageService,
    private readonly auditService: AuditService,
  ) {}

  async getState(userId: string) {
    const currentTermsVersion = getEnvironment().appTermsVersion;
    const user = await this.usersService.requireById(userId);
    const activeProfileId = user.guideProgress?.activeProfileId;
    const [activeProfile, latestProfile, profileCount] = await Promise.all([
      activeProfileId
        ? this.profilesRepository.findOne({ where: { id: activeProfileId, ownerId: userId, deletedAt: IsNull() } })
        : Promise.resolve(null),
      this.profilesRepository.findOne({
        where: {
          ownerId: userId,
          deletedAt: IsNull(),
        },
        order: {
          isSelf: 'DESC',
          createdAt: 'DESC',
        },
      }),
      this.profilesRepository.count({
        where: {
          ownerId: userId,
          deletedAt: IsNull(),
        },
      }),
    ]);
    const selectedProfile = activeProfile ?? latestProfile;

    const medicationCount = selectedProfile
      ? await this.medicationsRepository.count({
          where: {
            profileId: selectedProfile.id,
            deletedAt: IsNull(),
          },
        })
      : 0;

    const hasAcceptedCurrentTerms = Boolean(
      user.termsAcceptances?.some((acceptance) => acceptance.termsVersion === currentTermsVersion),
    );
    const hasAcceptedCareAuthority = await this.usersService.hasAcceptedCareAuthority(
      userId,
      CARE_AUTHORITY_CONSENT_VERSION,
    );

    return {
      user: mapUserProfile(user),
      preferences: user.preferences,
      guideProgress: user.guideProgress,
      currentTermsVersion,
      hasAcceptedCurrentTerms,
      careAuthorityVersion: CARE_AUTHORITY_CONSENT_VERSION,
      hasAcceptedCareAuthority,
      latestProfile: selectedProfile ? mapCareProfileEntity(selectedProfile, this.storageService) : null,
      profileCount,
      medicationCount,
    };
  }

  async updateState(userId: string, dto: UpdateOnboardingStateDto) {
    if (dto.activeProfileId) {
      const ownedProfile = await this.profilesRepository.findOne({
        where: { id: dto.activeProfileId, ownerId: userId, deletedAt: IsNull() },
        select: { id: true },
      });
      if (!ownedProfile) {
        throw new NotFoundException('Care profile not found.');
      }
    }

    const preferencePatch =
      dto.mode !== undefined ||
      dto.primaryConcern !== undefined ||
      dto.onboardingChecklistDismissed !== undefined
        ? {
            mode: dto.mode,
            primaryConcern: dto.primaryConcern,
            onboardingChecklistDismissed: dto.onboardingChecklistDismissed,
          }
        : null;

    const guidePatch =
      dto.currentStep !== undefined ||
      dto.completedSteps !== undefined ||
      dto.lastRoute !== undefined ||
      dto.activeProfileId !== undefined
        ? {
            currentStep: dto.currentStep,
            completedSteps: dto.completedSteps,
            lastRoute: dto.lastRoute,
            activeProfileId: dto.activeProfileId,
          }
        : null;

    await Promise.all([
      preferencePatch ? this.usersService.updatePreferences(userId, preferencePatch) : Promise.resolve(null),
      guidePatch ? this.usersService.updateGuideProgress(userId, guidePatch) : Promise.resolve(null),
    ]);

    return this.getState(userId);
  }

  async completeOnboarding(userId: string, dto: CompleteOnboardingDto, ipAddress?: string | null, userAgent?: string | null) {
    const user = await this.usersService.requireById(userId);
    const termsVersion = dto.termsVersion ?? getEnvironment().appTermsVersion;
    const completedSteps = mergeCompletedSteps(user.guideProgress?.completedSteps, [ONBOARDING_DONE_STEP]);

    const hasAcceptedCurrentTerms = Boolean(
      user.termsAcceptances?.some((acceptance) => acceptance.termsVersion === termsVersion),
    );

    // The attestation that this person may enter someone else's health information. Checked
    // here and not only in the browser: a consent gate the client can skip is not a gate,
    // and this is the record Welluna would be asked to produce.
    const hasAcceptedCareAuthority = await this.usersService.hasAcceptedCareAuthority(
      userId,
      CARE_AUTHORITY_CONSENT_VERSION,
    );

    if (!hasAcceptedCareAuthority && !dto.careAuthorityAccepted) {
      throw new BadRequestException(
        'Please confirm you may enter and manage this person’s health information before continuing.',
      );
    }

    await Promise.all([
      hasAcceptedCurrentTerms
        ? Promise.resolve(null)
        : this.usersService.acceptTerms(userId, termsVersion, ipAddress),
      hasAcceptedCareAuthority
        ? Promise.resolve(null)
        : this.usersService.recordCareAuthorityConsent(userId, CARE_AUTHORITY_CONSENT_VERSION, ipAddress, userAgent),
      this.usersService.updatePreferences(userId, {
        onboardingCompleted: true,
      }),
      this.usersService.updateGuideProgress(userId, {
        currentStep: ONBOARDING_DONE_STEP,
        completedSteps,
        lastRoute: '/onboarding/done',
      }),
    ]);

    if (!hasAcceptedCurrentTerms) {
      await this.auditService.record({
        userId: user.id,
        userEmail: user.email,
        userName: user.fullName,
        action: 'accept_terms',
        resourceType: 'auth',
        ipAddress,
        userAgent,
        metadata: { termsVersion },
      });
    }

    if (!hasAcceptedCareAuthority) {
      await this.auditService.record({
        userId: user.id,
        userEmail: user.email,
        userName: user.fullName,
        action: 'accept_care_authority',
        resourceType: 'auth',
        ipAddress,
        userAgent,
        metadata: { consentVersion: CARE_AUTHORITY_CONSENT_VERSION },
      });
    }

    const latestProfile = await this.profilesRepository.findOne({
      where: {
        ownerId: userId,
        deletedAt: IsNull(),
      },
      order: {
        isSelf: 'DESC',
        createdAt: 'DESC',
      },
    });

    const primaryConcern = user.preferences?.primaryConcern;
    const fallbackRedirect =
      primaryConcern === 'medications' && latestProfile
        ? `/medications?profileId=${encodeURIComponent(latestProfile.id)}&onboarding=true`
        : primaryConcern === 'appointments' && latestProfile
          ? `/appointments?profileId=${encodeURIComponent(latestProfile.id)}&onboarding=true`
          : primaryConcern === 'emergency' && latestProfile
            ? `/qr-card?profileId=${encodeURIComponent(latestProfile.id)}&onboarding=true`
            : primaryConcern === 'coordination' && latestProfile
              ? `/circle?profileId=${encodeURIComponent(latestProfile.id)}&onboarding=true`
              : '/dashboard';
    const redirectTo = isSafeInternalDestination(dto.destination) ? dto.destination! : fallbackRedirect;

    return {
      message: 'Onboarding completed successfully.',
      redirectTo,
      state: await this.getState(userId),
    };
  }
}
