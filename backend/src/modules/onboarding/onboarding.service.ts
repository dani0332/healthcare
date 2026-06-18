import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { getEnvironment } from '../../config/environment';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { mapCareProfileEntity } from '../profiles/profiles.mapper';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { mapUserProfile } from '../users/users.mapper';
import { UsersService } from '../users/users.service';
import { UpdateOnboardingStateDto } from './dto/update-onboarding-state.dto';
import { CompleteOnboardingDto } from './dto/complete-onboarding.dto';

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
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async getState(userId: string) {
    const currentTermsVersion = getEnvironment().appTermsVersion;
    const [user, latestProfile, profileCount] = await Promise.all([
      this.usersService.requireById(userId),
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

    const medicationCount = latestProfile
      ? await this.medicationsRepository.count({
          where: {
            profileId: latestProfile.id,
            deletedAt: IsNull(),
          },
        })
      : 0;

    const hasAcceptedCurrentTerms = Boolean(
      user.termsAcceptances?.some((acceptance) => acceptance.termsVersion === currentTermsVersion),
    );

    return {
      user: mapUserProfile(user),
      preferences: user.preferences,
      guideProgress: user.guideProgress,
      currentTermsVersion,
      hasAcceptedCurrentTerms,
      latestProfile: latestProfile ? mapCareProfileEntity(latestProfile, this.cloudinaryService) : null,
      profileCount,
      medicationCount,
    };
  }

  async updateState(userId: string, dto: UpdateOnboardingStateDto) {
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
      dto.currentStep !== undefined || dto.completedSteps !== undefined || dto.lastRoute !== undefined
        ? {
            currentStep: dto.currentStep,
            completedSteps: dto.completedSteps,
            lastRoute: dto.lastRoute,
          }
        : null;

    await Promise.all([
      preferencePatch ? this.usersService.updatePreferences(userId, preferencePatch) : Promise.resolve(null),
      guidePatch ? this.usersService.updateGuideProgress(userId, guidePatch) : Promise.resolve(null),
    ]);

    return this.getState(userId);
  }

  async completeOnboarding(userId: string, dto: CompleteOnboardingDto, ipAddress?: string | null) {
    const user = await this.usersService.requireById(userId);
    const termsVersion = dto.termsVersion ?? getEnvironment().appTermsVersion;
    const completedSteps = mergeCompletedSteps(user.guideProgress?.completedSteps, [ONBOARDING_DONE_STEP]);

    const hasAcceptedCurrentTerms = Boolean(
      user.termsAcceptances?.some((acceptance) => acceptance.termsVersion === termsVersion),
    );

    await Promise.all([
      hasAcceptedCurrentTerms
        ? Promise.resolve(null)
        : this.usersService.acceptTerms(userId, termsVersion, ipAddress),
      this.usersService.updatePreferences(userId, {
        onboardingCompleted: true,
      }),
      this.usersService.updateGuideProgress(userId, {
        currentStep: ONBOARDING_DONE_STEP,
        completedSteps,
        lastRoute: '/onboarding/done',
      }),
    ]);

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
