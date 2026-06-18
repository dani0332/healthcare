import type { AuthUser } from '@/types/auth';
import type { OnboardingStepKey } from '@/types/onboarding';
import type { OnboardingPrimaryConcern } from '@/types/user';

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
  concern: onboardingRoutes.concern,
  mode: onboardingRoutes.mode,
  preview: onboardingRoutes.preview,
  profile: onboardingRoutes.profile,
  'health-info': onboardingRoutes.healthInfo,
  medication: onboardingRoutes.medication,
  circle: onboardingRoutes.circle,
  done: onboardingRoutes.done,
};

export const onboardingSteps: OnboardingStepKey[] = [
  'concern',
  'mode',
  'preview',
  'profile',
  'health-info',
  'medication',
  'circle',
  'done',
];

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
    return lastRoute;
  }

  const currentStep = user?.guideProgress?.currentStep as OnboardingStepKey | undefined;
  if (currentStep && currentStep in onboardingStepRouteMap) {
    return onboardingStepRouteMap[currentStep];
  }

  return onboardingRoutes.root;
}

export function resolvePostOnboardingDestination(concern: OnboardingPrimaryConcern | null | undefined, profileId?: string | null) {
  if (!profileId) {
    return '/dashboard';
  }

  const encodedProfileId = encodeURIComponent(profileId);

  if (concern === 'medications') {
    return `/medications?profileId=${encodedProfileId}&onboarding=true`;
  }

  if (concern === 'appointments') {
    return `/appointments?profileId=${encodedProfileId}&onboarding=true`;
  }

  if (concern === 'emergency') {
    return `/qr-card?profileId=${encodedProfileId}&onboarding=true`;
  }

  if (concern === 'coordination') {
    return `/circle?profileId=${encodedProfileId}&onboarding=true`;
  }

  return '/dashboard';
}

export function formatConcernLabel(concern: OnboardingPrimaryConcern | null | undefined) {
  return onboardingPrimaryConcernOptions.find((option) => option.value === concern)?.label ?? 'Care coordination';
}
