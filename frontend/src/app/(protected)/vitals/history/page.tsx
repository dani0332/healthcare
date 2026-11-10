'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { VITALS_EXPORT_MAX_DAYS } from '@/components/vitals/vitals-export-dialog';
import {
  formatVitalDateTime,
  getVitalDisplayClassification,
  getVitalDotClass,
  getVitalTypeLabel,
  stripExpectedVitalNote,
  vitalTypeOptions,
} from '@/lib/vitals';
import { ExportRecordsButtons } from '@/components/shared/export-records-buttons';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectActiveProfileId } from '@/store/slices/profileSlice';
import type { VitalType } from '@/types/vitals';

const PAGE_SIZE = 25;

/**
 * Every vital reading on file for one care profile, and nothing else.
 *
 * "View all vitals" used to widen the trend range and scroll to a history section that the
 * vitals page keeps hidden, so it read as doing nothing at all. A reading history is its own
 * thing to look at — usually to find one number from a few weeks ago, or to read a run of
 * them down the page — and it does not want the summary cards, the trend chart and the
 * reference ranges above it. So it is a page.
 */
export default function VitalsHistoryPage() {
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const { data: profiles } = useGetProfilesQuery();
  const [type, setType] = useState<VitalType | 'all'>('all');
  const [page, setPage] = useState(1);

  const profileId = activeProfileId ?? profiles?.[0]?.id ?? null;
  const profileName = profiles?.find((profile) => profile.id === profileId)?.fullName ?? null;

  // Changing the filter while on page 4 of the old filter shows an empty table, which looks
  // like no readings rather than no readings on that page.
  useEffect(() => {
    setPage(1);
  }, [type, profileId]);

  const from = useMemo(
    () => new Date(Date.now() - VITALS_EXPORT_MAX_DAYS * 86_400_000).toISOString().slice(0, 10),
    [],
  );

  const { data, isLoading, isFetching, isError } = useGetVitalsQuery(
    profileId
      ? { profileId, from, page, limit: PAGE_SIZE, ...(type === 'all' ? {} : { type }) }
      : undefined,
    { skip: !profileId },
  );

  const rows = useMemo(
    () => [...(data?.items ?? [])].sort((first, second) => new Date(second.measuredAt).getTime() - new Date(first.measuredAt).getTime()),
    [data?.items],
  );
  const total = data?.total ?? 0;

  // Printing and exporting are reading, so they follow the permission that let this page
  // open at all. A Viewer may take the list to an appointment; they still cannot change it.
  const { can } = useProfilePermissions(profileId ?? undefined);
  const canExport = can('vitals.view');

  /**
   * What Print and Export produce: the rows on screen, with the filter that produced them.
   *
   * Deliberately the current page of the current filter rather than everything held. The
   * buttons sit directly under the table, and a file that quietly contained more than the
   * table above it would be the more surprising of the two.
   */
  const exportOptions = {
    title: 'All vitals',
    profileName: profileName ?? 'Care profile',
    rows,
    note:
      type === 'all'
        ? `All vitals · last ${VITALS_EXPORT_MAX_DAYS} days`
        : `${getVitalTypeLabel(type)} · last ${VITALS_EXPORT_MAX_DAYS} days`,
    columns: [
      { header: 'When', value: (vital: (typeof rows)[number]) => formatVitalDateTime(vital.measuredAt) },
      { header: 'Vital', value: (vital: (typeof rows)[number]) => getVitalTypeLabel(vital.vitalType) },
      { header: 'Value', value: (vital: (typeof rows)[number]) => vital.displayValue },
      { header: 'Status', value: (vital: (typeof rows)[number]) => getVitalDisplayClassification(vital)?.label ?? 'Normal' },
      { header: 'Notes', value: (vital: (typeof rows)[number]) => stripExpectedVitalNote(vital.notes) },
      { header: 'Recorded by', value: (vital: (typeof rows)[number]) => vital.loggedByName ?? 'Caregiver' },
    ],
  };

  return (
    <main className="mx-auto w-full max-w-[1180px] space-y-6 pb-12">
      <header>
        <Link href="/vitals" className="text-sm font-semibold text-[#108135] hover:underline">
          &larr; Back to vitals
        </Link>
        <h1 className="mt-2 page-title">All vitals</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">
          {profileName ? `Every reading recorded for ${profileName}.` : 'Every reading recorded for this care profile.'}{' '}
          Vitals are kept for {VITALS_EXPORT_MAX_DAYS} days.
        </p>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
        {[{ value: 'all' as const, label: 'All vitals' }, ...vitalTypeOptions].map((option) => (
          <button
            key={option.value}
            type="button"
            onClick={() => setType(option.value)}
            aria-pressed={type === option.value}
            className={`h-10 rounded-lg border px-4 text-sm font-medium transition ${
              type === option.value
                ? 'border-[#108135] bg-[#EBF4EE] text-[#108135]'
                : 'border-[#DCE4DE] bg-white text-[#1A2E22] hover:bg-[#F7FBF8]'
            }`}
          >
            {option.label}
          </button>
        ))}
        </div>
        {/* Always present, not only when there are rows: the buttons disable themselves on
            an empty list, and a control that vanishes is one somebody goes looking for. */}
        {canExport ? <ExportRecordsButtons options={exportOptions} emptyMessage="No readings to export." /> : null}
      </div>

      {!profileId ? (
        <section className="rounded-2xl border border-[#DDE7E1] bg-white p-6 text-sm text-[#5C6D5F]">
          Add a care profile to start recording vitals.
        </section>
      ) : isLoading ? (
        <section className="rounded-2xl border border-[#DDE7E1] bg-white p-6 text-sm text-[#5C6D5F]">Loading readings...</section>
      ) : isError ? (
        <section className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336]">
          We could not load vital readings right now.
        </section>
      ) : rows.length === 0 ? (
        <section className="rounded-2xl border border-[#DDE7E1] bg-white p-6">
          <h2 className="font-display text-xl text-[#1A2E22]">No readings yet</h2>
          <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
            {type === 'all'
              ? `Nothing has been recorded for this profile in the last ${VITALS_EXPORT_MAX_DAYS} days.`
              : `No ${getVitalTypeLabel(type).toLowerCase()} readings in the last ${VITALS_EXPORT_MAX_DAYS} days.`}
          </p>
          <Link href="/vitals" className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F]">
            Log a reading
          </Link>
        </section>
      ) : (
        <>
          <section className="overflow-hidden rounded-2xl border border-[#DDE7E1] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="bg-[#F1F6F2] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1A2E22]">
                  <tr>
                    <th className="px-4 py-3">When</th>
                    <th className="px-3 py-3">Vital</th>
                    <th className="px-3 py-3">Value</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Notes</th>
                    <th className="px-4 py-3">Recorded by</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7EEE9]">
                  {rows.map((vital) => {
                    const classification = getVitalDisplayClassification(vital);
                    return (
                      <tr key={vital.id} className="align-top hover:bg-[#FBFDFB]">
                        <td className="whitespace-nowrap px-4 py-4 font-semibold text-[#1A2E22]">{formatVitalDateTime(vital.measuredAt)}</td>
                        <td className="whitespace-nowrap px-3 py-4">{getVitalTypeLabel(vital.vitalType)}</td>
                        <td className="whitespace-nowrap px-3 py-4">{vital.displayValue}</td>
                        <td className="px-3 py-4">
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF4EE] px-2.5 py-1 font-medium text-[#108135]">
                            <span className={`h-1.5 w-1.5 rounded-full ${getVitalDotClass(classification?.tone)}`} />
                            {classification?.label ?? 'Normal'}
                          </span>
                        </td>
                        <td className="max-w-[220px] px-3 py-4 text-[#5C6D5F]">{stripExpectedVitalNote(vital.notes) || '—'}</td>
                        <td className="whitespace-nowrap px-4 py-4 text-[#5C6D5F]">{vital.loggedByName ?? 'Caregiver'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>

          {total > PAGE_SIZE ? (
            <nav className="flex flex-col gap-3 rounded-2xl border border-[#DDE7E1] bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between" aria-label="Reading history pages">
              <p className="text-sm text-[#5C6D5F]">
                Showing {(page - 1) * PAGE_SIZE + 1}-{Math.min(page * PAGE_SIZE, total)} of {total} readings
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page === 1 || isFetching}
                  className="rounded-lg border border-[#DCE8E0] bg-white px-4 py-2 text-sm font-semibold text-[#0B8738] transition hover:bg-[#F7FBF8] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => setPage((current) => current + 1)}
                  disabled={!data?.hasMore || isFetching}
                  className="rounded-lg bg-[#0B8738] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#08712F] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </nav>
          ) : null}
        </>
      )}
    </main>
  );
}
