'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { vitalRoutes } from '@/lib/routes';
import { classifyBloodPressureReading, isExpectedVitalReading } from '@/lib/vitals';
import { useGetNotificationReadsQuery, useMarkNotificationsReadMutation } from '@/store/api/notificationsApi';
import type { Vital } from '@/types/vitals';

/** Past this, a reading is old news rather than something to act on now. */
const RECENT_DAYS = 7;

function WarningIcon() {
  return (
    <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" aria-hidden>
      <path d="M12 3.5 2.6 20h18.8L12 3.5Z" strokeLinejoin="round" />
      <path d="M12 10v4.2M12 17.3v.1" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Warns on the dashboard when the latest blood pressure reading is above the normal range.
 *
 * One reading, one warning — no trend analysis, and nothing about any other vital. An
 * earlier version watched for runs across several vitals; this is the simpler behaviour that
 * was asked for in its place.
 *
 * Severity follows the thresholds already used to classify a single reading elsewhere in the
 * app, so the dashboard and the vitals page cannot disagree about what counts as high. A
 * reading a caregiver marked as expected for that person is left alone, unless it is in the
 * crisis range, which is never "expected".
 *
 * Dismissals persist through the same per-user store the notification bell uses, keyed on
 * the reading — so closing it keeps it closed, and the next elevated reading raises a new
 * one rather than inheriting that dismissal.
 */
export function BloodPressureWarning({ profileId, vitals }: { profileId: string | null; vitals: Vital[] }) {
  const { data: reads } = useGetNotificationReadsQuery(profileId ? { profileId } : undefined, { skip: !profileId });
  const [markRead] = useMarkNotificationsReadMutation();

  const warning = useMemo(() => {
    const latest = vitals
      .filter((vital) => vital.vitalType === 'blood_pressure' && vital.systolic != null && vital.diastolic != null)
      .sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime())[0];

    if (!latest) return null;

    const measuredAt = new Date(latest.measuredAt).getTime();
    if (!Number.isFinite(measuredAt)) return null;
    if (Date.now() - measuredAt > RECENT_DAYS * 24 * 60 * 60 * 1000) return null;

    const classification = classifyBloodPressureReading(latest.systolic as number, latest.diastolic as number);
    if (classification.bucket === 'normal') return null;
    if (classification.bucket !== 'crisis' && isExpectedVitalReading(latest.notes)) return null;

    return {
      key: `bp-warning-${latest.id}`,
      reading: `${latest.systolic}/${latest.diastolic} mmHg`,
      bucket: classification.bucket,
      label: classification.label,
    };
  }, [vitals]);

  if (!warning) return null;
  if ((reads?.keys ?? []).includes(warning.key)) return null;

  // Red for high and crisis, orange for elevated — so severity is legible before the words.
  const severe = warning.bucket === 'high' || warning.bucket === 'crisis';
  const tone = severe
    ? { border: 'border-[#E4B4AD]', bg: 'bg-[#FDF4F2]', icon: 'bg-[#FCEBEB] text-[#B6453A]', text: 'text-[#9B4336]', button: 'border-[#D7B8B2] text-[#9B4336] hover:bg-[#FBEAE7]' }
    : { border: 'border-[#F2C98B]', bg: 'bg-[#FFF7E8]', icon: 'bg-[#FDEFD4] text-[#8A5A13]', text: 'text-[#8A5A13]', button: 'border-[#E0B979] text-[#8A5A13] hover:bg-[#FCEFD8]' };

  return (
    <section role="alert" className={`flex flex-wrap items-start gap-4 rounded-2xl border ${tone.border} ${tone.bg} px-4 py-4 sm:px-5`}>
      <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${tone.icon}`} aria-hidden>
        <WarningIcon />
      </span>

      <div className="min-w-0 flex-1">
        <p className={`text-base font-bold ${tone.text}`}>
          {warning.bucket === 'crisis' ? 'Blood pressure is very high' : 'Blood pressure is elevated'}
        </p>
        <p className={`mt-1 text-sm leading-6 ${tone.text}`}>
          The latest reading was <span className="font-semibold">{warning.reading}</span> ({warning.label}), which is
          above the normal range.{' '}
          {warning.bucket === 'crisis'
            ? 'Contact a doctor without delay.'
            : 'Consider logging another reading or speaking to the care team.'}
        </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <Link
          href={`${vitalRoutes.list}?type=blood_pressure`}
          className={`inline-flex min-h-10 items-center justify-center rounded-lg border bg-white px-4 text-sm font-semibold transition ${tone.button}`}
        >
          Review vitals
        </Link>
        <button
          type="button"
          aria-label="Dismiss blood pressure warning"
          onClick={() => {
            if (profileId) void markRead({ keys: [warning.key], profileId });
          }}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg text-xl leading-none transition hover:bg-white/70 ${tone.text}`}
        >
          &times;
        </button>
      </div>
    </section>
  );
}
