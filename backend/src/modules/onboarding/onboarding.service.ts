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
    const user = await this.usersService.requireById(userId);
    const currentTermsVersion = getEnvironment().appTermsVersion;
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

    const medicationCount = latestProfile
      ? await this.medicationsRepository.count({
          where: {
            profileId: latestProfile.id,
            deletedAt: IsNull(),
          },
        })
      : 0;

    return {
      user: mapUserProfile(user),
      preferences: user.preferences,
      guideProgress: user.guideProgress,
      currentTermsVersion,
      hasAcceptedCurrentTerms: await this.usersService.hasAcceptedTermsVersion(userId, currentTermsVersion),
      latestProfile: latestProfile ? mapCareProfileEntity(latestProfile, this.cloudinaryService) : null,
      profileCount: await this.profilesRepository.count({
        where: {
          ownerId: userId,
          deletedAt: IsNull(),
        },
      }),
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

    if (preferencePatch) {
      await this.usersService.updatePreferences(userId, preferencePatch);
    }

    if (guidePatch) {
      await this.usersService.updateGuideProgress(userId, guidePatch);
    }

    return this.getState(userId);
  }

  async completeOnboarding(userId: string, dto: CompleteOnboardingDto, ipAddress?: string | null) {
    const user = await this.usersService.requireById(userId);
    const termsVersion = dto.termsVersion ?? getEnvironment().appTermsVersion;
    const completedSteps = mergeCompletedSteps(user.guideProgress?.completedSteps, [ONBOARDING_DONE_STEP]);

    const hasAcceptedCurrentTerms = await this.usersService.hasAcceptedTermsVersion(userId, termsVersion);
    if (!hasAcceptedCurrentTerms) {
      await this.usersService.acceptTerms(userId, termsVersion, ipAddress);
    }

    await this.usersService.updatePreferences(userId, {
      onboardingCompleted: true,
    });

    await this.usersService.updateGuideProgress(userId, {
      currentStep: ONBOARDING_DONE_STEP,
      completedSteps,
      lastRoute: '/onboarding/done',
    });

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
    const redirectTo =
      primaryConcern === 'medications' && latestProfile
        ? `/medications?profileId=${encodeURIComponent(latestProfile.id)}`
        : '/dashboard';

    return {
      message: 'Onboarding completed successfully.',
      redirectTo,
      state: await this.getState(userId),
    };
  }
}
