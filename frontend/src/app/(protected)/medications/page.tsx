'use client';

import Link from 'next/link';
import { MedicationCard } from '@/components/medications/medication-card';
import { MedicationInteractionChecker } from '@/components/medications/medication-interaction-checker';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function MedicationsPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const { data: medications, isLoading, isFetching, isError } = useGetMedicationsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const activeCount = medications?.filter((medication) => medication.isActive).length ?? 0;
  const activeMedications = medications?.filter((medication) => medication.isActive) ?? [];
  const inactiveMedications = medications?.filter((medication) => !medication.isActive) ?? [];
  const reviewCount = medications?.filter((medication) => medication.needsReview).length ?? 0;
  const refillTrackedCount = medications?.filter((medication) => Boolean(medication.refillDate)).length ?? 0;
  const zipCode = profiles?.find((profile) => profile.id === resolvedProfileId)?.zipCode ?? null;

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              Medications
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5c6d5f]">
              Keep prescriptions, refill planning, and caregiver notes together for the currently active care profile.
            </p>
            {activeProfile ? (
              <p className="mt-3 text-sm font-medium text-[#4A7A5C]">Active profile: {activeProfile.label}</p>
            ) : null}
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={medicationRoutes.create}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              New medication
            </Link>
            <Link
              href={medicationRoutes.import}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Import medications
            </Link>
            <Link
              href={medicationRoutes.today}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Today&apos;s medications
            </Link>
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
              Medications are attached to care profiles, not directly to the account. Add a profile first, then return here to build the medication list.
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
          <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Medications</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{medications?.length ?? 0}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Active now</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{activeCount}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Refill tracked</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{refillTrackedCount}</p>
            </article>
            <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Needs review</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{reviewCount}</p>
            </article>
          </section>

          {isLoading || isFetching ? (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              Loading medications...
            </section>
          ) : isError ? (
            <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              We could not load medications right now.
            </section>
          ) : medications && medications.length > 0 ? (
            <div className="space-y-6">
              <section className="space-y-4">
                {activeMedications.length === 0 ? (
                  <p className="rounded-2xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm text-[#5C6D5F]">
                    No active medications. See inactive below or add a new one.
                  </p>
                ) : (
                  activeMedications.map((medication) => (
                    <MedicationCard key={medication.id} medication={medication} zipCode={zipCode} />
                  ))
                )}
              </section>

              {activeMedications.length >= 2 ? (
                <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
                  <MedicationInteractionChecker medications={activeMedications} />
                </section>
              ) : null}

              {inactiveMedications.length > 0 ? (
                <details className="group rounded-2xl border border-[#E8E0D8] bg-white/90 p-1 shadow-sm open:pb-4">
                  <summary className="cursor-pointer list-none rounded-xl px-4 py-3 text-sm font-semibold text-[#8A9A8D] transition-colors hover:bg-[#F3EEE8] [&::-webkit-details-marker]:hidden">
                    <span className="inline-flex w-full items-center justify-between gap-2">
                      <span>
                        Inactive / discontinued <span className="font-normal text-[#5C6D5F]">({inactiveMedications.length})</span>
                      </span>
                      <span className="text-[#8A9A8D] transition-transform group-open:rotate-180" aria-hidden>
                        v
                      </span>
                    </span>
                  </summary>
                  <div className="space-y-3 border-t border-[#E8E0D8] px-3 pt-4 opacity-90">
                    {inactiveMedications.map((medication) => (
                      <MedicationCard key={medication.id} medication={medication} zipCode={zipCode} />
                    ))}
                  </div>
                </details>
              ) : null}
            </div>
          ) : (
            <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">No medications yet</p>
                <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                  Start the medication list
                </h2>
                <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                  Add the first prescription for this profile so refill planning and caregiver notes stay in one protected place.
                </p>
                <Link
                  href={medicationRoutes.create}
                  className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
                >
                  Add medication
                </Link>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}
