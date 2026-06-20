'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { authRoutes } from '@/lib/routes';
import { onboardingRoutes } from '@/lib/onboarding';
import type { OnboardingStepKey, UpdateOnboardingStateInput } from '@/types/onboarding';
import { onboardingApi, useGetOnboardingStateQuery, useUpdateOnboardingStateMutation } from '@/store/api/onboardingApi';
import { useAppDispatch } from '@/store/hooks';

type UseOnboardingStepOptions = {
  allowCompleted?: boolean;
};

export function useOnboardingStep(step: OnboardingStepKey, route: string, options: UseOnboardingStepOptions = {}) {
  const router = useRouter();
  const dispatch = useAppDispatch();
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

    const alreadySynced =
      data.guideProgress?.currentStep === step &&
      (data.guideProgress?.lastRoute?.trim() ?? null) === route;

    if (alreadySynced) {
      syncedRef.current = true;
      return;
    }

    syncedRef.current = true;
    void updateState({
      currentStep: step,
      lastRoute: route,
      completedSteps: data.guideProgress?.completedSteps ?? [],
    });
  }, [data, options.allowCompleted, route, router, step, updateState]);

  const saveState = async (payload: UpdateOnboardingStateInput) => {
    const patchResult = dispatch(
      onboardingApi.util.updateQueryData('getOnboardingState', undefined, (draft) => {
        if (!draft) {
          return;
        }

        if (payload.mode !== undefined || payload.primaryConcern !== undefined || payload.onboardingChecklistDismissed !== undefined) {
          draft.preferences = {
            ...(draft.preferences ?? {
              mode: 'caregiver',
              notificationSettings: {},
              primaryConcern: null,
              onboardingCompleted: false,
              onboardingChecklistDismissed: false,
            }),
            ...(payload.mode !== undefined ? { mode: payload.mode } : {}),
            ...(payload.primaryConcern !== undefined ? { primaryConcern: payload.primaryConcern } : {}),
            ...(payload.onboardingChecklistDismissed !== undefined
              ? { onboardingChecklistDismissed: payload.onboardingChecklistDismissed }
              : {}),
          };
        }

        if (
          payload.currentStep !== undefined ||
          payload.completedSteps !== undefined ||
          payload.lastRoute !== undefined ||
          payload.activeProfileId !== undefined
        ) {
          draft.guideProgress = {
            ...(draft.guideProgress ?? {
              currentStep: 'concern',
              completedSteps: [],
              lastRoute: null,
            }),
            ...(payload.currentStep !== undefined ? { currentStep: payload.currentStep } : {}),
            ...(payload.completedSteps !== undefined ? { completedSteps: payload.completedSteps } : {}),
            ...(payload.lastRoute !== undefined ? { lastRoute: payload.lastRoute } : {}),
            ...(payload.activeProfileId !== undefined ? { activeProfileId: payload.activeProfileId } : {}),
          };
        }
      }),
    );

    try {
      return await updateState(payload).unwrap();
    } catch (error) {
      patchResult.undo();
      throw error;
    }
  };

  const saveStateInBackground = (payload: UpdateOnboardingStateInput, errorMessage: string) => {
    void saveState(payload).catch(() => {
      toast.error(errorMessage);
    });
  };

  return {
    state: data,
    isLoading,
    isFetching,
    isSaving: updateStateMeta.isLoading,
    error,
    refetch,
    saveState,
    saveStateInBackground,
    onboardingRoot: onboardingRoutes.root,
  };
}
