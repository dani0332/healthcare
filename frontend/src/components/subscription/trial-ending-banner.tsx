'use client';

import Link from 'next/link';
import { checkoutRoutes } from '@/lib/routes';
import { useGetCurrentSubscriptionQuery } from '@/store/api/subscriptionApi';

/** Shown once a trial is this close to converting. Matches the email's lead time. */
const WARN_WITHIN_DAYS = 7;

function daysUntil(iso: string) {
  const end = new Date(iso);
  if (Number.isNaN(end.getTime())) return null;
  // Rounded up: with 20 hours left, "1 day" is closer to the truth than "0 days", and
  // "0 days left" reads as already over.
  return Math.ceil((end.getTime() - Date.now()) / 86_400_000);
}

/**
 * Warns in the app that a free trial is about to become a charge.
 *
 * The emailed reminder goes out three days before, which only reaches someone who reads
 * that address. This is the same warning where they are already looking, and it is the
 * difference between a customer choosing to continue and a customer finding a charge they
 * did not expect.
 */
export function TrialEndingBanner() {
  const { data: subscription } = useGetCurrentSubscriptionQuery();

  if (!subscription || subscription.status !== 'trialing' || !subscription.trial_ends_at) return null;

  const remaining = daysUntil(subscription.trial_ends_at);
  if (remaining === null || remaining > WARN_WITHIN_DAYS) return null;

  const endsOn = new Date(subscription.trial_ends_at).toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });

  // Past the date but still marked trialling — the webhook has not landed yet. Say the
  // trial has ended rather than claiming a negative number of days.
  const headline =
    remaining <= 0
      ? 'Your free trial has ended'
      : remaining === 1
        ? 'Your free trial ends tomorrow'
        : `Your free trial ends in ${remaining} days`;

  return (
    <section
      className="flex flex-wrap items-start gap-4 rounded-xl border border-[#E8B86D]/60 bg-[#FEF7E8] px-5 py-4"
      role="status"
    >
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white/70 text-[#9b6a18]" aria-hidden>
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" strokeLinecap="round" />
        </svg>
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-bold text-[#7a5312]">{headline}</p>
        <p className="mt-1 text-sm leading-6 text-[#7a5312]">
          {remaining <= 0
            ? `Your trial ended on ${endsOn}. Billing continues on your current plan unless you cancel.`
            : `On ${endsOn}, your subscription continues and billing begins. Cancel before then and you will not be charged.`}
        </p>
      </div>
      <Link
        // In-app checkout rather than the public pricing page.
        href={checkoutRoutes.list}
        className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-lg border border-[#9b6a18] bg-white px-4 text-sm font-semibold text-[#7a5312] transition hover:bg-[#FDF6E6]"
      >
        Review plan
      </Link>
    </section>
  );
}
