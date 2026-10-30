'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useGetCurrentSubscriptionQuery } from '@/store/api/subscriptionApi';
import { authRoutes } from '@/lib/routes';

function getRemainingDays(trialEndsAt: string) {
  const remainingMs = new Date(trialEndsAt).getTime() - Date.now();
  return Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
}

export function TrialCountdownBanner() {
  const { data: subscription, isLoading } = useGetCurrentSubscriptionQuery();
  const [remainingDays, setRemainingDays] = useState<number | null>(null);

  useEffect(() => {
    if (!subscription?.trial_ends_at || subscription.status !== 'trialing') {
      setRemainingDays(null);
      return;
    }

    const update = () => setRemainingDays(getRemainingDays(subscription.trial_ends_at!));
    update();
    const timer = window.setInterval(update, 60 * 1000);
    return () => window.clearInterval(timer);
  }, [subscription?.status, subscription?.trial_ends_at]);

  const trialLabel = useMemo(() => {
    if (remainingDays === null) return null;
    if (remainingDays === 0) return 'Your free trial ends today';
    return `${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} left in your free trial`;
  }, [remainingDays]);

  if (isLoading || !trialLabel || subscription?.status !== 'trialing') return null;

  return (
    <div className="border-b border-[#E8D8C8] bg-[#FFF8F1] px-4 py-2.5 sm:px-6 lg:px-8">
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className="flex items-center gap-2 font-medium text-[#754A2D]">
          <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F2A97E]/25 text-[#9A542C]" aria-hidden>
            ⏳
          </span>
          <span>{trialLabel}</span>
        </p>
        <Link
          href={authRoutes.settings}
          className="inline-flex min-h-9 w-fit items-center justify-center rounded-full border border-[#C98255] px-4 py-1.5 text-xs font-semibold text-[#8B4A24] transition hover:bg-[#FCEBDD] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C98255] focus-visible:ring-offset-2"
        >
          View plan
        </Link>
      </div>
    </div>
  );
}
