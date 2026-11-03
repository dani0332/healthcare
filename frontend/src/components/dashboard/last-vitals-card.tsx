import Link from 'next/link';
import type { Vital, VitalClassificationTone } from '@/types/vitals';

const vitalLabels: Record<Vital['vitalType'], string> = {
  blood_pressure: 'Blood Pressure',
  blood_sugar: 'Blood Sugar',
  weight: 'Weight',
  spo2: 'Oxygen',
  oxygen: 'Oxygen',
  temperature: 'Temperature',
  heart_rate: 'Heart Rate',
};

const statusClasses: Record<VitalClassificationTone, string> = {
  green: 'text-[#108135]',
  amber: 'text-[#B56A2B]',
  red: 'text-[#A32D2D]',
  blue: 'text-[#46607A]',
  purple: 'text-[#6B4C8A]',
  slate: 'text-[#5C6D5F]',
};

function relativeTime(iso: string | undefined) {
  if (!iso) return 'No recent reading';

  const measuredAt = new Date(iso).getTime();
  if (Number.isNaN(measuredAt)) return 'Recently';

  const minutes = Math.max(0, Math.floor((Date.now() - measuredAt) / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min${minutes === 1 ? '' : 's'} ago`;

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? '' : 's'} ago`;

  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? '' : 's'} ago`;
}

type Props = { profileId: string; vital: Vital | null };

export function LastVitalsCard({ profileId, vital }: Props) {
  const label = vital ? vitalLabels[vital.vitalType] : 'No recent vitals';
  const value = vital?.displayValue || 'No reading recorded';
  const detail = vital?.classification?.label || (vital ? 'Recorded' : 'Log a vital to see it here');
  const detailClass = vital?.classification?.tone ? statusClasses[vital.classification.tone] : 'text-[#5C6D5F]';

  // The pink here made the card look like an error beside the green summary card it shares
  // a row with. Matched to that card; the reading's own status still carries its own colour.
  return (
    <article className="rounded-2xl border border-[#DDEBE2] bg-[#F7FCF9] p-4 sm:p-6 2xl:col-span-5">
      <h2 className="flex items-center gap-2 text-base font-semibold leading-none tracking-[-0.01em]">
        <img src="/images/dashboard/vitals-heartbeat.svg" alt="" className="h-7 w-7" />
        Last Vitals <span className="font-normal">({relativeTime(vital?.measuredAt)})</span>
      </h2>

      <div className="mt-6 ml-0 border-l-2 border-[#BFE0C9] pl-4 sm:ml-3.5 sm:pl-6">
        <div>
            <p className="text-base font-bold text-[#1A2E22]">{label}</p>
            <p className="mt-4">{value}</p>
            <div className="mt-4 flex flex-col gap-4 md:flex-row md:items-start md:justify-between md:gap-6">
              <p className={`flex items-center gap-2 text-sm ${detailClass}`}>
                {vital?.classification?.bucket === 'crisis' ? (
                  <img src="/images/dashboard/vitals-alert-dot.svg" alt="" className="h-2.5 w-2.5" aria-hidden />
                ) : (
                  <span className="h-2.5 w-2.5 rounded-full bg-current" aria-hidden />
                )}
                {detail}
              </p>
              <Link href={`/vitals?profileId=${encodeURIComponent(profileId)}`} className="inline-flex h-12 w-full shrink-0 items-center justify-center rounded-lg border border-[#16803B] px-7 text-sm font-semibold text-[#16803B] transition hover:bg-[#F7FCF9] md:w-auto">
                View Vitals
              </Link>
            </div>
        </div>
      </div>
    </article>
  );
}
