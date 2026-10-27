'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { CheckinForm } from '@/components/checkin/checkin-form';
import { EmptyCheckin } from '@/components/empty-states/empty-checkin';
import { addDaysToDateKey, formatLocalDateKey, getFeelingOption, moodColor } from '@/lib/checkins';
import { profileRoutes } from '@/lib/routes';
import { useGetCheckinsQuery } from '@/store/api/checkinsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useProfilePermissions } from '@/lib/use-profile-permissions';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';

function formatCheckinLabel(value: string | null | undefined, fallback = '-') {
  if (!value) return fallback;
  return value
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
    .join(' ');
}

export default function CheckinPage() {
  const searchParams = useSearchParams();
  const dispatch = useAppDispatch();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const queryProfileId = searchParams.get('profileId');

  const { data: profiles, isLoading: isProfilesLoading } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });

  useEffect(() => {
    if (!profiles?.length) return;

    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId) && queryProfileId !== activeProfileId) {
      dispatch(setActiveProfileId(queryProfileId));
      return;
    }

    if (!activeProfileId && profiles[0]) {
      dispatch(setActiveProfileId(profiles[0].id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const resolvedProfileId =
    activeProfileId ??
    (queryProfileId && profiles?.some((profile) => profile.id === queryProfileId) ? queryProfileId : undefined) ??
    profiles?.[0]?.id ??
    undefined;

  // Today's check-in is a create the first time and a correction after that, so either
  // permission is enough to show the form; the server picks the right one per request.
  const { canAny } = useProfilePermissions(resolvedProfileId ?? null);
  const canLogCheckin = canAny('checkins.add', 'checkins.edit');
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? 'them';

  const todayYmd = formatLocalDateKey(new Date());
  const start7 = addDaysToDateKey(todayYmd, -6);
  const { data: todayRows, isLoading: isTodayLoading } = useGetCheckinsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          from: todayYmd,
          to: todayYmd,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const { data: historyRows, isLoading: isHistoryLoading } = useGetCheckinsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          from: start7,
          to: todayYmd,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const isLoading = isProfilesLoading || isTodayLoading || isHistoryLoading;
  const todayRow = todayRows?.[0] ?? null;
  const history = historyRows ?? [];

  if (!isProfilesLoading && (profiles?.length ?? 0) === 0) {
    return (
      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6">
        <div className="rounded-xl border border-dashed border-[#DCE8E0] bg-[#F7FAF8] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Profiles required</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">Create a care profile first</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Daily check-ins are attached to care profiles, not directly to the account. Create a profile first, then return here to start tracking wellbeing.
          </p>
          <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]">
            Create care profile
          </Link>
        </div>
      </section>
    );
  }

  return (
    <main className="space-y-6">

      {isLoading ? (
        <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 text-sm text-[#5C6D5F]">
          Loading check-in details...
        </section>
      ) : resolvedProfileId ? (
        <div className="space-y-6">
          {canLogCheckin ? (
            <CheckinForm profileId={resolvedProfileId} elderName={activeProfileName} checkinDate={todayYmd} existing={todayRow} />
          ) : (
            <section className="rounded-2xl border border-[#DCE8E0] bg-[#F6FAF7] p-5 text-sm text-[#5C6D5F]">
              <p className="font-semibold text-[#1A2E22]">View-only access</p>
              <p className="mt-2 leading-6">
                Your role on this profile can read the check-in history below but not record one. Ask the profile owner
                if you should be able to.
              </p>
            </section>
          )}

          <section className="w-full overflow-hidden rounded-2xl border border-[#DCE8E0] bg-white p-4 sm:p-6">
            <h2 className="font-display text-lg text-[#1A2E22]">Last 7 days</h2>
            <div className="mt-4 overflow-x-auto">
              {history.length === 0 ? (
                <div>
                  <EmptyCheckin />
                </div>
              ) : (
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-[#DCE8E0] bg-[#F3F8F4] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
                    <tr>
                      <th className="px-5 py-3">Date</th>
                      <th className="px-4 py-3">Feeling</th>
                      <th className="px-4 py-3">Mood</th>
                      <th className="px-4 py-3">Medications</th>
                      <th className="px-4 py-3">Sleep</th>
                      <th className="px-4 py-3">Appetite</th>
                      <th className="px-5 py-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE8E0]">
                    {history.map((item) => {
                      const feeling = getFeelingOption(item.feelingScore);

                      return (
                        <tr key={item.checkinDate} className="hover:bg-[#F6FAF7]">
                          <td className="px-5 py-4 font-medium text-[#1A2E22]">{item.checkinDate}</td>
                          <td className="px-4 py-4">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#DCE8E0] bg-[#F1F8F3] text-xl"
                                aria-hidden
                              >
                                {feeling.emoji}
                              </span>
                              <span className="text-sm font-medium text-[#5C6D5F]">{feeling.label}</span>
                            </span>
                          </td>
                          <td className="px-4 py-4 font-medium" style={{ color: moodColor(item.mood) }}>
                            {formatCheckinLabel(item.mood, 'Unknown')}
                          </td>
                          <td className="px-4 py-4 text-[#5C6D5F]">
                            {item.medicationsTaken == null ? '-' : item.medicationsTaken ? 'Taken' : 'Not taken'}
                          </td>
                          <td className="px-4 py-4 text-[#5C6D5F]">{formatCheckinLabel(item.sleepQuality)}</td>
                          <td className="px-4 py-4 text-[#5C6D5F]">{formatCheckinLabel(item.appetite)}</td>
                          <td className="max-w-[300px] px-5 py-4 text-[#5C6D5F]">{item.notes?.trim() || '-'}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </div>
      ) : null}
    </main>
  );
}
