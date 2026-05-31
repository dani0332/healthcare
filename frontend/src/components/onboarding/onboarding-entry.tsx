'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { authRoutes } from '@/lib/routes';
import { onboardingRoutes, resolveOnboardingResumePath } from '@/lib/onboarding';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useGetOnboardingStateQuery } from '@/store/api/onboardingApi';

export function OnboardingEntry() {
  const router = useRouter();
  const { data, isLoading } = useGetOnboardingStateQuery();

  useEffect(() => {
    if (!data) {
      return;
    }

    if (data.user.isAdmin) {
      router.replace(authRoutes.adminDashboard);
      return;
    }

    if (data.preferences?.onboardingCompleted) {
      router.replace(authRoutes.dashboard);
      return;
    }

    const destination = resolveOnboardingResumePath(data.user);
    router.replace(destination === onboardingRoutes.root ? onboardingRoutes.concern : destination);
  }, [data, router]);

  return <OnboardingLoadingCard title={isLoading ? 'Restoring onboarding...' : 'Routing to your setup...'} />;
}
