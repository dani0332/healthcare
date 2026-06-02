'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { VitalEntryModal } from '@/components/vitals/vital-entry-modal';
import { VitalRecordCard } from '@/components/vitals/vital-record-card';
import { VitalsTrendChart } from '@/components/vitals/vitals-trend-chart';
import { buildVitalStatCards, getVitalErrorMessage, getVitalTypeLabel, vitalTypeOptions } from '@/lib/vitals';
import { profileRoutes } from '@/lib/routes';
import { useDeleteVitalMutation, useGetVitalTrendsQuery, useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';
import type { Vital, VitalType } from '@/types/vitals';

export default function VitalsPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const [selectedType, setSelectedType] = useState<VitalType>('blood_pressure');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingVital, setEditingVital] = useState<Vital | null>(null);
  const [deleteVital, deleteState] = useDeleteVitalMutation();

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  const { data: vitalsResponse, isLoading, isFetching, isError } = useGetVitalsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          type: selectedType,
          page: 1,
          limit: 24,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const { data: trend, isLoading: isTrendLoading } = useGetVitalTrendsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          type: selectedType,
        }
      : ({} as never),
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const vitals = vitalsResponse?.items ?? [];
  const statCards = useMemo(() => buildVitalStatCards(vitals), [vitals]);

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

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              Vitals
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5c6d5f]">
              Log blood pressure, glucose, oxygen, temperature, weight, and heart-rate readings for the currently active care profile.
            </p>
            {activeProfileName ? <p className="mt-3 text-sm font-medium text-[#4A7A5C]">Active profile: {activeProfileName}</p> : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={openCreateModal}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              Log reading
            </button>
            <Link
              href={profileRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              View profiles
            </Link>
          </div>
        </div>
      </section>

      {!isProfilesLoading && (profiles?.length ?? 0) === 0 ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profiles required</p>
            <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
              Create a care profile first
            </h2>
            <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
              Vitals are attached to care profiles, not directly to the account. Create a profile first, then return here to log readings safely.
            </p>
            <Link
              href={profileRoutes.create}
              className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Create care profile
            </Link>
          </div>
        </section>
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
                      active ? 'bg-[#7BAE8A] text-white' : 'border border-[#e6ddd3] bg-white text-[#5c6d5f] hover:bg-[#faf7f3]'
                    }`}
                  >
                    {option.label}
                  </button>
                );
              })}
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

          <VitalsTrendChart type={selectedType} trend={trend} isLoading={isTrendLoading} />

          {isLoading || isFetching ? (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              Loading {getVitalTypeLabel(selectedType).toLowerCase()} readings...
            </section>
          ) : isError ? (
            <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              We could not load vital readings right now.
            </section>
          ) : vitals.length > 0 ? (
            <section className="grid gap-4 xl:grid-cols-2">
              {vitals.map((vital) => (
                <VitalRecordCard
                  key={vital.id}
                  vital={vital}
                  onEdit={openEditModal}
                  onDelete={handleDelete}
                  isDeleting={deleteState.isLoading}
                />
              ))}
            </section>
          ) : (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">No readings yet</p>
                <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                  Start the {getVitalTypeLabel(selectedType).toLowerCase()} log
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                  Capture the first reading for this profile so trend charts and recent history can start building inside the protected workspace.
                </p>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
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
  );
}
