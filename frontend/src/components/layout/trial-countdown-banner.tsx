'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useGetCurrentSubscriptionQuery } from '@/store/api/subscriptionApi';
import { checkoutRoutes } from '@/lib/routes';

/** Inside this many days the bar stops being informational and starts asking for something. */
const URGENT_WITHIN_DAYS = 3;

function getRemainingDays(trialEndsAt: string) {
  const remainingMs = new Date(trialEndsAt).getTime() - Date.now();
  // Rounded up: with 20 hours to go, "1 day left" is closer to the truth than "0 days left".
  return Math.max(0, Math.ceil(remainingMs / (1000 * 60 * 60 * 24)));
}

function HourglassIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path d="M7 3h10M7 21h10M8 3v4a4 4 0 0 0 1.5 3.1L12 12l-2.5 1.9A4 4 0 0 0 8 17v4M16 3v4a4 4 0 0 1-1.5 3.1L12 12l2.5 1.9A4 4 0 0 1 16 17v4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * How much of the free trial is left, on every page of the app.
 *
 * Recomputed on an interval rather than only at mount, because this is a place people leave
 * open: a tab opened on the last evening of a trial would otherwise still claim a day
 * remaining the next morning.
 *
 * It also carries the state after the trial runs out. A subscription whose trial ended
 * without a card on file goes unpaid or past due, and that is the same conversation one step
 * later — so it belongs in the same bar rather than in a second one somewhere else.
 */
export function TrialCountdownBanner() {
  const { data: subscription, isLoading } = useGetCurrentSubscriptionQuery();
  const [remainingDays, setRemainingDays] = useState<number | null>(null);

  // A care circle member is on the account holder's plan; counting down a trial at them,
  // or asking for a card, is about somebody else's billing.
  const covered = subscription?.access_state === 'covered_by_account_holder';
  const trialing = !covered && subscription?.status === 'trialing' && Boolean(subscription?.trial_ends_at);
  const lapsed = !covered && (subscription?.status === 'unpaid' || subscription?.status === 'past_due');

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

  const message = useMemo(() => {
    if (lapsed) return 'Your free trial has ended. Add a payment method to keep using Welluna.';
    if (remainingDays === null) return null;
    if (remainingDays === 0) return 'Your free trial ends today.';
    return `${remainingDays} ${remainingDays === 1 ? 'day' : 'days'} left in your free trial.`;
  }, [lapsed, remainingDays]);

  if (isLoading || !message || (!trialing && !lapsed)) return null;

  const urgent = lapsed || (remainingDays !== null && remainingDays <= URGENT_WITHIN_DAYS);

  return (
    <div
      role="status"
      className={`border-b px-4 py-2.5 sm:px-6 lg:px-8 ${
        urgent ? 'border-[#DDE7E1] bg-[#FFF8F1]' : 'border-[#DDEBE2] bg-[#EEF6F0]'
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1440px] flex-col gap-2 text-sm sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <p className={`flex items-center gap-2 font-medium ${urgent ? 'text-[#754A2D]' : 'text-[#265C3C]'}`}>
          <span
            className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${
              urgent ? 'bg-[#F2A97E]/25 text-[#9A542C]' : 'bg-[#0B8738]/12 text-[#0B8738]'
            }`}
            aria-hidden
          >
            <HourglassIcon />
          </span>
          <span>{message}</span>
        </p>
        <Link
          href={checkoutRoutes.list}
          className={`inline-flex min-h-9 w-fit items-center justify-center rounded-full border px-4 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${
            urgent
              ? 'border-[#C98255] text-[#8B4A24] hover:bg-[#FCEBDD] focus-visible:ring-[#C98255]'
              : 'border-[#0B8738] text-[#0B8738] hover:bg-[#E3F2E8] focus-visible:ring-[#0B8738]'
          }`}
        >
          Add a payment method
        </Link>
      </div>
    </div>
  );
}
