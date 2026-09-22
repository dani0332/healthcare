'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { VitalEntryModal } from '@/components/vitals/vital-entry-modal';
import { VitalReferenceRanges } from '@/components/vitals/vital-reference-ranges';
import { VitalsTrendChart } from '@/components/vitals/vitals-trend-chart';
import { VitalsReadingsTable } from '@/components/vitals/vitals-readings-table';
import { VitalsLockedLayout } from '@/components/vitals/vitals-locked-layout';
import { buildVitalStatCards, formatVitalDateTime, getVitalErrorMessage, getVitalTypeLabel, vitalTypeOptions } from '@/lib/vitals';
import { useDeleteVitalMutation, useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { Vital, VitalTrendDirection, VitalType } from '@/types/vitals';

export default function VitalsPage() {
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const [selectedType, setSelectedType] = useState<VitalType>('blood_pressure');
  const [trendRange, setTrendRange] = useState<'30' | '90' | 'all'>('30');
  const [printRange, setPrintRange] = useState<'7' | '30' | '60'>('30');
  const [page, setPage] = useState(1);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVital, setEditingVital] = useState<Vital | null>(null);
  const [deleteVital, deleteState] = useDeleteVitalMutation();

  const { data: profiles, isLoading: isProfilesLoading, isError: isProfilesError } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;
  const trendFrom = useMemo(() => {
    if (trendRange === 'all') return undefined;
    return new Date(Date.now() - Number(trendRange) * 24 * 60 * 60 * 1000).toISOString();
  }, [trendRange]);
  const printFrom = useMemo(() => new Date(Date.now() - Number(printRange) * 24 * 60 * 60 * 1000).toISOString(), [printRange]);

  const { data: vitalsResponse, isLoading, isFetching, isError } = useGetVitalsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          type: selectedType,
          ...(trendFrom ? { from: trendFrom } : {}),
          page,
          limit: 25,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const { data: printVitalsResponse, isFetching: isPrintVitalsFetching } = useGetVitalsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          from: printFrom,
          page: 1,
          limit: 500,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const vitals = vitalsResponse?.items ?? [];
  const printVitals = useMemo(
    () => [...(printVitalsResponse?.items ?? [])].sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime()),
    [printVitalsResponse?.items],
  );
  const trendForChart = useMemo(() => {
    if (vitals.length < 2) {
      return {
        type: selectedType,
        points: vitals,
        summary: {
          count: vitals.length,
          trendDirection: null,
          latestReading: vitals[0] ?? null,
        },
      };
    }

    const points = [...vitals].sort((left, right) => new Date(left.measuredAt).getTime() - new Date(right.measuredAt).getTime());
    const values = points
      .map((point) => {
        if (point.vitalType === 'blood_pressure') return point.systolic;
        if (point.vitalType === 'blood_sugar') return point.bloodSugarValue == null ? null : point.bloodSugarUnit === 'mmol/L' ? point.bloodSugarValue * 18 : point.bloodSugarValue;
        if (point.vitalType === 'weight') return point.weightValue;
        if (point.vitalType === 'temperature') return point.temperatureValue;
        if (point.vitalType === 'spo2' || point.vitalType === 'oxygen') return point.oxygenSaturation;
        if (point.vitalType === 'heart_rate') return point.heartRate;
        return null;
      })
      .filter((value): value is number => typeof value === 'number' && Number.isFinite(value));

    const midpoint = Math.floor(values.length / 2);
    const previous = values.slice(0, midpoint);
    const recent = values.slice(midpoint);
    const previousAverage = previous.length ? previous.reduce((sum, value) => sum + value, 0) / previous.length : null;
    const recentAverage = recent.length ? recent.reduce((sum, value) => sum + value, 0) / recent.length : null;
    const difference = previousAverage == null || recentAverage == null ? 0 : recentAverage - previousAverage;
    const trendDirection: VitalTrendDirection = values.length < 4 || Math.abs(difference) < 2 ? 'steady' : difference > 0 ? 'rising' : 'falling';

    return {
      type: selectedType,
      points,
      summary: {
        count: points.length,
        trendDirection,
        latestReading: points[points.length - 1] ?? null,
      },
    };
  }, [selectedType, vitals]);
  const statCards = useMemo(
    () => buildVitalStatCards(
      vitalsResponse?.total ?? 0,
      vitalsResponse?.summary?.flaggedCount ?? null,
      trendForChart?.summary?.latestReading ?? vitals[0] ?? null,
    ),
    [trendForChart?.summary?.latestReading, vitals, vitalsResponse?.summary?.flaggedCount, vitalsResponse?.total],
  );

  useEffect(() => {
    setPage(1);
  }, [resolvedProfileId, selectedType]);

  async function handleDelete(vitalId: string) {
    const confirmed = window.confirm('Delete this vital reading? This action cannot be undone.');
    if (!confirmed) {
      return;
    }

    try {
      await deleteVital(vitalId).unwrap();
      toast.success('Vital deleted.');
    } catch (error) {
      toast.error(getVitalErrorMessage(error, 'Could not delete this vital.'));
    }
  }

  function openCreateModal() {
    setEditingVital(null);
    setIsModalOpen(true);
  }

  function openEditModal(vital: Vital) {
    setEditingVital(vital);
    setIsModalOpen(true);
  }

  function handlePrintVitals() {
    if (isPrintVitalsFetching) {
      toast.info('Preparing vitals report. Please try again in a moment.');
      return;
    }

    window.print();
  }

  return (
    <main className="mx-auto w-full max-w-[1180px] space-y-6 pb-12 print:max-w-none print:space-y-0 print:p-0">
      <div className="print:hidden">
        <VitalsLockedLayout
          activeProfileId={resolvedProfileId}
          profiles={(profiles ?? []).map((profile) => ({ id: profile.id, label: profile.fullName }))}
          vitals={printVitals}
          selectedType={selectedType}
          trendRange={trendRange}
          onProfileChange={(profileId) => dispatch(setActiveProfileId(profileId))}
          onTypeChange={setSelectedType}
          onTrendRangeChange={setTrendRange}
          onLogVital={openCreateModal}
          onExport={handlePrintVitals}
          onEdit={openEditModal}
          onDelete={handleDelete}
          isDeleting={deleteState.isLoading}
        />
      </div>
      <div className="space-y-6 print:hidden">
      <header>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Health</p>
            <h1 className="mt-2 font-display text-3xl font-medium text-[#1A2E22]">Health Vitals</h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5C6D5F]">
              Track health readings over time and keep the care circle informed.
            </p>
            {activeProfileName ? <p className="mt-3 text-sm font-medium text-[#315C42]">Active profile: {activeProfileName}</p> : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-2xl bg-[#3B6B4E] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#315C42]"
            >
              Log reading
            </button>
          </div>
        </div>
      </header>

      {isProfilesError ? (
        <section className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] p-6 text-sm text-[#7a3d32] shadow-sm">
          We could not load the active care profile. Please refresh and try again.
        </section>
      ) : isProfilesLoading || !resolvedProfileId ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 text-sm text-[#5C6D5F] shadow-sm">Preparing your care profile...</section>
      ) : (
        <>
          <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <div className="flex flex-wrap gap-2">
              {vitalTypeOptions.map((option) => {
                const active = option.value === selectedType;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setSelectedType(option.value)}
                    className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                      active ? 'bg-[#3B6B4E] text-white' : 'border border-[#e6ddd3] bg-white text-[#5c6d5f] hover:bg-[#faf7f3]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#efe7de] pt-4">
              <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#8b7d6d]">Trend range</span>
              {([['30', '30 days'], ['90', '90 days'], ['all', 'All time']] as const).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setTrendRange(value)}
                  className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                    trendRange === value ? 'bg-[#3B6B4E] text-white shadow-sm' : 'border border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="mt-4 flex flex-col gap-3 border-t border-[#efe7de] pt-4 md:flex-row md:items-center md:justify-between">
              <div className="flex flex-wrap items-center gap-2">
                <span className="mr-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#8b7d6d]">Print period</span>
                {([['7', 'Last 7 days'], ['30', 'Last 30 days'], ['60', 'Last 60 days']] as const).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setPrintRange(value)}
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                      printRange === value ? 'bg-[#3B6B4E] text-white shadow-sm' : 'border border-[#3B6B4E]/40 bg-white text-[#315C42] hover:bg-[#EBF4EE]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={handlePrintVitals}
                className="inline-flex items-center justify-center rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42] disabled:cursor-not-allowed disabled:opacity-60"
                disabled={isPrintVitalsFetching}
              >
                {isPrintVitalsFetching ? 'Preparing report...' : 'Print vitals'}
              </button>
            </div>
          </section>

          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            {statCards.map((card) => (
              <article key={card.label} className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">{card.label}</p>
                <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{card.value}</p>
              </article>
            ))}
          </section>

          <VitalsTrendChart type={selectedType} trend={trendForChart} isLoading={isLoading || isFetching} />
          <VitalReferenceRanges type={selectedType} />

          {isLoading || isFetching ? (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              Loading {getVitalTypeLabel(selectedType).toLowerCase()} readings...
            </section>
          ) : isError ? (
            <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              We could not load vital readings right now.
            </section>
          ) : vitals.length > 0 ? (
            <>
              <div id="vitals-history">
                <VitalsReadingsTable type={selectedType} vitals={vitals} onEdit={openEditModal} onDelete={handleDelete} isDeleting={deleteState.isLoading} />
              </div>

              {(vitalsResponse?.total ?? 0) > 25 ? (
                <nav className="flex flex-col gap-3 rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm sm:flex-row sm:items-center sm:justify-between" aria-label="Reading history pages">
                  <p className="text-sm text-[#5C6D5F]">
                    Showing {(page - 1) * 25 + 1}-{Math.min(page * 25, vitalsResponse?.total ?? 0)} of {vitalsResponse?.total ?? 0} readings
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setPage((current) => Math.max(1, current - 1))}
                      disabled={page === 1 || isFetching}
                      className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#315C42] hover:bg-[#FDF8F4] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Previous
                    </button>
                    <button
                      type="button"
                      onClick={() => setPage((current) => current + 1)}
                      disabled={!vitalsResponse?.hasMore || isFetching}
                      className="rounded-full bg-[#3B6B4E] px-4 py-2 text-sm font-semibold text-white hover:bg-[#315C42] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                    </button>
                  </div>
                </nav>
              ) : null}
            </>
          ) : (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">No readings yet</p>
                <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                  Start the {getVitalTypeLabel(selectedType).toLowerCase()} log
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                  Capture the first reading for this profile so trend charts and recent history can start building.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 inline-flex rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]"
                >
                  Log first reading
                </button>
              </div>
            </section>
          )}
        </>
      )}

      <VitalEntryModal
        open={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        profileId={resolvedProfileId ?? ''}
        profileName={activeProfileName}
        selectedType={editingVital?.vitalType ?? selectedType}
        vital={editingVital}
      />
      </div>

      <section className="hidden bg-white text-[#1A2E22] print:block">
        <header className="border-b border-[#d8d0c8] pb-4">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Welluna vitals report</p>
          <h1 className="mt-2 font-serif text-3xl">Vitals for {activeProfileName ?? 'active profile'}</h1>
          <div className="mt-3 grid gap-1 text-sm text-[#5C6D5F]">
            <p>Period: Last {printRange} days</p>
            <p>Generated: {formatVitalDateTime(new Date().toISOString())}</p>
            <p>Total readings: {printVitalsResponse?.total ?? printVitals.length}</p>
          </div>
        </header>

        {printVitals.length > 0 ? (
          <table className="mt-6 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-[#d8d0c8] bg-[#F3EEE8]">
                <th className="p-2">Date and time</th>
                <th className="p-2">Type</th>
                <th className="p-2">Reading</th>
                <th className="p-2">Context</th>
                <th className="p-2">Status</th>
                <th className="p-2">Logged by</th>
                <th className="p-2">Notes</th>
              </tr>
            </thead>
            <tbody>
              {printVitals.map((vital) => (
                <tr key={vital.id} className="border-b border-[#ece4dc] align-top">
                  <td className="p-2">{formatVitalDateTime(vital.measuredAt)}</td>
                  <td className="p-2">{getVitalTypeLabel(vital.vitalType)}</td>
                  <td className="p-2 font-semibold">{vital.displayValue}</td>
                  <td className="p-2">
                    {vital.vitalType === 'blood_pressure'
                      ? vital.heartRate != null ? `${vital.heartRate} BPM` : '-'
                      : vital.vitalType === 'blood_sugar'
                        ? vital.bloodSugarContext?.replace('_', ' ') ?? '-'
                        : '-'}
                  </td>
                  <td className="p-2">{vital.classification?.label ?? '-'}</td>
                  <td className="p-2">{vital.loggedByName ?? 'Caregiver'}</td>
                  <td className="p-2">{vital.notes?.trim() || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <p className="mt-6 rounded-xl border border-[#d8d0c8] p-4 text-sm text-[#5C6D5F]">No vitals were logged in the selected period.</p>
        )}
      </section>
    </main>
  );
}
