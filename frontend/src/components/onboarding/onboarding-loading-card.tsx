'use client';

import { OnboardingCard } from './onboarding-card';

type OnboardingLoadingCardProps = {
  title?: string;
  description?: string;
  showSkeleton?: boolean;
};

export function OnboardingLoadingCard({
  title = 'Loading your onboarding flow...',
  description = 'We are restoring your setup so you can continue where you left off.',
  showSkeleton = true,
}: OnboardingLoadingCardProps) {
  return (
    <OnboardingCard title={title} description={description} hideProgress>
      {showSkeleton ? (
        <div className="space-y-3">
          <div className="h-4 w-32 animate-pulse rounded-full bg-[#DDE7E1]" />
          <div className="h-24 animate-pulse rounded-[1.25rem] bg-[#f6f2ed]" />
          <div className="h-12 animate-pulse rounded-full bg-[#DDE7E1]" />
        </div>
      ) : null}
    </OnboardingCard>
  );
}
