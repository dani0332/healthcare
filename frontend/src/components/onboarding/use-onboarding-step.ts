'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { authRoutes } from '@/lib/routes';
import { onboardingRoutes } from '@/lib/onboarding';
import type { OnboardingStepKey, UpdateOnboardingStateInput } from '@/types/onboarding';
import { useGetOnboardingStateQuery, useUpdateOnboardingStateMutation } from '@/store/api/onboardingApi';

type UseOnboardingStepOptions = {
  allowCompleted?: boolean;
};

export function useOnboardingStep(step: OnboardingStepKey, route: string, options: UseOnboardingStepOptions = {}) {
  const router = useRouter();
  const syncedRef = useRef(false);
  const { data, isLoading, isFetching, error, refetch } = useGetOnboardingStateQuery();
  const [updateState, updateStateMeta] = useUpdateOnboardingStateMutation();

  useEffect(() => {
    if (!data) {
      return;
    }

    if (data.user.isAdmin) {
      router.replace(authRoutes.adminDashboard);
      return;
    }

    if (data.preferences?.onboardingCompleted && !options.allowCompleted) {
      router.replace(authRoutes.dashboard);
      return;
    }

    if (syncedRef.current) {
      return;
    }

    syncedRef.current = true;
    void updateState({
      currentStep: step,
      lastRoute: route,
      completedSteps: data.guideProgress?.completedSteps ?? [],
    });
  }, [data, options.allowCompleted, route, router, step, updateState]);

  const saveState = async (payload: UpdateOnboardingStateInput) => updateState(payload).unwrap();

  return {
    state: data,
    isLoading,
    isFetching,
    isSaving: updateStateMeta.isLoading,
    error,
    refetch,
    saveState,
    onboardingRoot: onboardingRoutes.root,
  };
}
