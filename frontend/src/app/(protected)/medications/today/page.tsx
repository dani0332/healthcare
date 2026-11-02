'use client';

import Link from 'next/link';
import { MedicationDoseTracker } from '@/components/medications/medication-dose-tracker';
import {
  addDaysYmd,
  adherenceForDay,
  adherenceStreakEndingOn,
  dotClass,
  formatLocalYmd,
  motivationalForStreak,
  weekDatesContaining,
} from '@/lib/medication-adherence';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { useGetMedicationsQuery, useListProfileDosesQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function MedicationsTodayPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);

  const { data: profiles } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  const resolvedProfileId = activeProfileId ?? profiles?.[0]?.id ?? undefined;
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  const { data: medications = [], isLoading, isError } = useGetMedicationsQuery(
    resolvedProfileId ? { profileId: resolvedProfileId, isActive: true } : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );
  const today = new Date();
  const todayYmd = formatLocalYmd(today);
  const week = weekDatesContaining(today);
  // The endpoint now caps a range at 62 days, where this page used to ask for 120. The
  // streak it computes is therefore bounded by the window fetched — a pre-existing fault
  // in this page, now with a smaller bound. Both are superseded by the planned
  // server-computed adherence summary.
  const streakStart = addDaysYmd(todayYmd, -61);
  const { data: history, isLoading: isHistoryLoading } = useListProfileDosesQuery(
    { profileId: resolvedProfileId ?? '', start: streakStart, end: todayYmd, limit: 50 },
    { skip: !authInitialized || !isAuthenticated || !resolvedProfileId },
  );
  const doses = history?.doses ?? [];
  const medicationIds = medications.map((medication) => medication.id);
  const allTakenToday =
    medicationIds.length > 0 &&
    medicationIds.every((id) =>
      doses.some(
        (dose) =>
          dose.medicationId === id &&
          dose.takenAt !== null &&
          formatLocalYmd(new Date(dose.scheduledAt ?? dose.takenAt)) === todayYmd,
      ),
    );
  const streak = adherenceStreakEndingOn(todayYmd, todayYmd, medicationIds, doses);
  const message = motivationalForStreak(streak, allTakenToday);

  if (!resolvedProfileId || !activeProfileName) {
    return (
      <section className="rounded-[1.75rem] border border-[#DDE7E1] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-sm text-[#5c6d5f]">Select or create a care profile before viewing today&apos;s medications.</p>
        <div className="mt-4 flex gap-3">
          <Link href={profileRoutes.create} className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#0B8738] px-5 text-sm font-semibold text-white transition hover:bg-[#08712F] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/25">
            Create care profile
          </Link>
          <Link href={medicationRoutes.list} className="inline-flex min-h-10 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8]">
            Back to medications
          </Link>
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#DDE7E1] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Today</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">Today&apos;s medications</h1>
            <p className="mt-2 text-sm text-[#5c6d5f]">For {activeProfileName}</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href={medicationRoutes.list} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8]">
              Back to medications
            </Link>
          </div>
        </div>
      </section>

      {isLoading ? (
        <section className="rounded-[1.75rem] border border-[#DDE7E1] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading today&apos;s medications...
        </section>
      ) : isError ? (
        <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          We could not load today&apos;s medications right now.
        </section>
      ) : medications.length > 0 ? (
        <>
          <section className={`rounded-2xl border border-[#DDE7E1] bg-white p-5 shadow-sm sm:p-6 ${allTakenToday ? 'border-[#3B6B4E]/50 ring-1 ring-[#3B6B4E]/25' : ''}`}>
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-3xl" aria-hidden>{allTakenToday ? '*' : '+'}</span>
              <div>
                <p className={`font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium ${allTakenToday ? 'text-[#2d5c3d]' : 'text-[#1A2E22]'}`}>
                  {medicationIds.length === 0 ? 'No medications' : `${streak} day streak`}
                </p>
                <p className="mt-1 text-sm text-[#5C6D5F]">{isHistoryLoading ? 'Loading adherence...' : message}</p>
              </div>
            </div>

            <div className="mt-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">This week</p>
              <div className="mt-3 flex justify-between gap-1 sm:gap-2">
                {week.map((ymd) => {
                  const status = adherenceForDay(ymd, todayYmd, medicationIds, doses);
                  const date = new Date(`${ymd}T12:00:00`);
                  const label = date.toLocaleDateString(undefined, { weekday: 'short' });
                  return (
                    <div key={ymd} className="flex flex-1 flex-col items-center gap-1.5">
                      <span className="text-[10px] font-medium uppercase text-[#8A9A8D]">{label}</span>
                      <span
                        className={`h-3.5 w-3.5 rounded-full ${dotClass(status)}`}
                        title={status === 'future' ? 'Upcoming' : status === 'full' ? 'All taken' : status === 'partial' ? 'Some taken' : 'None taken'}
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </section>

          <section className="space-y-4">
            {medications.map((medication) => (
              <MedicationDoseTracker
                key={medication.id}
                medicationId={medication.id}
                medicationName={medication.name}
                frequency={medication.frequency}
              />
            ))}
          </section>
        </>
      ) : (
        <section className="rounded-[1.75rem] border border-[#DDE7E1] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-sm text-[#5c6d5f]">No active medications are available for this profile yet.</p>
        </section>
      )}
    </div>
  );
}
