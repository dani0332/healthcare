'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { vitalRoutes } from '@/lib/routes';
import { detectVitalTrendAlerts } from '@/lib/vital-trends';
import { useGetNotificationReadsQuery, useMarkNotificationsReadMutation } from '@/store/api/notificationsApi';
import type { Vital } from '@/types/vitals';

function HeartIcon() {
  return (
    <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
      <path
        d="M4.6 12.2C2.4 7.8 7.5 4.4 10.5 7.5l1.5 1.6 1.6-1.6c3-3.1 8.1.3 5.9 4.7-1.6 3.4-7.5 7.3-7.5 7.3s-5.9-3.9-7.4-7.3Z"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Tells the care team when a vital has been running high.
 *
 * Fires on a run of consecutive readings above a published threshold, not on any single
 * increase — see `detectVitalTrendAlerts` for why that restraint matters.
 *
 * Dismissals ride on the same per-user read store the notification bell uses, so closing one
 * closes it for good rather than until the next page load, and only for the person who
 * closed it. The key includes the newest reading in the run, so a fresh reading that is
 * still high raises it again rather than inheriting an old dismissal.
 *
 * The wording stays descriptive. It says what was measured and suggests logging another
 * reading or contacting the care team; it does not name a condition and does not say
 * anything about medication.
 */
export function VitalTrendAlerts({ profileId, vitals }: { profileId: string | null; vitals: Vital[] }) {
  const { data: reads } = useGetNotificationReadsQuery(profileId ? { profileId } : undefined, { skip: !profileId });
  const [markRead] = useMarkNotificationsReadMutation();

  const dismissed = useMemo(() => new Set(reads?.keys ?? []), [reads?.keys]);
  const alerts = useMemo(() => detectVitalTrendAlerts(vitals), [vitals]);
  const visible = alerts.filter((alert) => !dismissed.has(alert.key));

  if (visible.length === 0) return null;

  return (
    <div className="space-y-3">
      {visible.map((alert) => (
        <section
          key={alert.key}
          role="status"
          className="flex flex-wrap items-start gap-4 rounded-2xl border border-[#E8C4C4] bg-white px-4 py-4 sm:px-5"
        >
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FCEBEB] text-[#B6453A]" aria-hidden>
            <HeartIcon />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-base font-bold text-[#1A2E22]">{alert.title}</p>
            <p className="mt-1 text-sm leading-6 text-[#5C6D5F]">{alert.detail}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Link
              href={`${vitalRoutes.list}?type=${alert.vitalType}`}
              className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#D7B8B2] px-4 text-sm font-semibold text-[#9B4336] transition hover:bg-[#FEF5F4]"
            >
              Review vitals
            </Link>
            <button
              type="button"
              aria-label={`Dismiss ${alert.title}`}
              onClick={() => {
                if (profileId) void markRead({ keys: [alert.key], profileId });
              }}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-xl leading-none text-[#789087] transition hover:bg-[#F3F6F4] hover:text-[#1A2E22]"
            >
              ×
            </button>
          </div>
        </section>
      ))}
    </div>
  );
}
