import type { AuthUser } from '@/types/auth';
import type { OnboardingStepKey } from '@/types/onboarding';
import type { OnboardingPrimaryConcern, UserMode } from '@/types/user';

export const onboardingRoutes = {
  root: '/onboarding',
  concern: '/onboarding/concern',
  mode: '/onboarding/mode',
  preview: '/onboarding/preview',
  profile: '/onboarding/profile',
  healthInfo: '/onboarding/health-info',
  medication: '/onboarding/medication',
  circle: '/onboarding/circle',
  done: '/onboarding/done',
} as const;

export const onboardingStepRouteMap: Record<OnboardingStepKey, string> = {
  concern: onboardingRoutes.mode,
  mode: onboardingRoutes.concern,
  preview: onboardingRoutes.preview,
  profile: onboardingRoutes.profile,
  'health-info': onboardingRoutes.healthInfo,
  medication: onboardingRoutes.medication,
  circle: onboardingRoutes.circle,
  done: onboardingRoutes.done,
};

export const onboardingSteps: OnboardingStepKey[] = [
  'mode',
  'concern',
  'profile',
  'medication',
  'circle',
  'done',
];

export function getOnboardingStepCount(mode: UserMode | null | undefined) {
  return mode === 'self' ? 4 : 5;
}

export const onboardingPrimaryConcernOptions: Array<{
  value: OnboardingPrimaryConcern;
  label: string;
  description: string;
}> = [
  {
    value: 'medications',
    label: 'Medications and refills',
    description: 'Start by organizing prescriptions, doses, and refill planning.',
  },
  {
    value: 'appointments',
    label: 'Upcoming appointments',
    description: 'Stay ready for doctor visits and follow-up care.',
  },
  {
    value: 'emergency',
    label: 'Emergency information',
    description: 'Keep important medical information easy to reach when it matters most.',
  },
  {
    value: 'coordination',
    label: 'Family coordination',
    description: 'Give everyone a shared source of truth around care updates.',
  },
];

export function appendCompletedOnboardingStep(existing: string[] | undefined, step: string) {
  return Array.from(new Set([...(existing ?? []), step]));
}

export function isOnboardingComplete(user: AuthUser | null | undefined) {
  return Boolean(user?.preferences?.onboardingCompleted);
}

export function resolveOnboardingResumePath(user: AuthUser | null | undefined) {
  const lastRoute = user?.guideProgress?.lastRoute?.trim();
  if (lastRoute && lastRoute.startsWith('/onboarding')) {
    if (lastRoute.startsWith(onboardingRoutes.preview)) {
      return `${onboardingRoutes.profile}${user?.preferences?.mode === 'self' ? '?mode=self' : ''}`;
    }

    if (lastRoute.startsWith(onboardingRoutes.healthInfo)) {
      const profileId = user?.guideProgress?.activeProfileId;
      return profileId
        ? `${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}&profile=created`
        : onboardingRoutes.profile;
    }

    return lastRoute;
  }

  const currentStep = user?.guideProgress?.currentStep as OnboardingStepKey | undefined;
  if (currentStep === 'preview') {
    return `${onboardingRoutes.profile}${user?.preferences?.mode === 'self' ? '?mode=self' : ''}`;
  }

  if (currentStep === 'health-info') {
    const profileId = user?.guideProgress?.activeProfileId;
    return profileId
      ? `${onboardingRoutes.medication}?profileId=${encodeURIComponent(profileId)}&profile=created`
      : onboardingRoutes.profile;
  }

  if (currentStep && currentStep in onboardingStepRouteMap) {
    return onboardingStepRouteMap[currentStep];
  }

  return onboardingRoutes.root;
}

export function resolvePostOnboardingDestination(_concern: OnboardingPrimaryConcern | null | undefined, _profileId?: string | null) {
  return '/dashboard';
}

export function formatConcernLabel(concern: OnboardingPrimaryConcern | null | undefined) {
  return onboardingPrimaryConcernOptions.find((option) => option.value === concern)?.label ?? 'Care coordination';
}
