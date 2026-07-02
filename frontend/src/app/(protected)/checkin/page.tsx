'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { CheckinForm } from '@/components/checkin/checkin-form';
import { EmptyCheckin } from '@/components/empty-states/empty-checkin';
import { addDaysToDateKey, formatLocalDateKey, getFeelingOption, moodColor } from '@/lib/checkins';
import { authRoutes, profileRoutes } from '@/lib/routes';
import { useGetCheckinsQuery } from '@/store/api/checkinsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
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
  const router = useRouter();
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
  const activeProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? 'them';

  function handleSelectProfile(profileId: string) {
    dispatch(setActiveProfileId(profileId));
    router.replace(`/checkin?profileId=${encodeURIComponent(profileId)}`, { scroll: false });
  }

  const todayYmd = formatLocalDateKey(new Date());
  const start7 = addDaysToDateKey(todayYmd, -6);
  const monthStart = useMemo(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1), []);
  const monthEnd = useMemo(() => new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0), []);
  const monthStartYmd = formatLocalDateKey(monthStart);
  const monthEndYmd = formatLocalDateKey(monthEnd);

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

  const { data: monthRows, isLoading: isMonthLoading } = useGetCheckinsQuery(
    resolvedProfileId
      ? {
          profileId: resolvedProfileId,
          from: monthStartYmd,
          to: monthEndYmd,
        }
      : undefined,
    {
      skip: !authInitialized || !isAuthenticated || !resolvedProfileId,
    },
  );

  const isLoading = isProfilesLoading || isTodayLoading || isHistoryLoading || isMonthLoading;
  const todayRow = todayRows?.[0] ?? null;
  const history = historyRows ?? [];
  const moodByDay = Object.fromEntries((monthRows ?? []).map((row) => [row.checkinDate, row.mood]));

  const firstDow = monthStart.getDay();
  const daysInMonth = monthEnd.getDate();
  const cells: (number | null)[] = [];
  for (let index = 0; index < firstDow; index += 1) cells.push(null);
  for (let day = 1; day <= daysInMonth; day += 1) cells.push(day);

  if (!isProfilesLoading && (profiles?.length ?? 0) === 0) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profiles required</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">Create a care profile first</h2>
          <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
            Daily check-ins are attached to care profiles, not directly to the account. Create a profile first, then return here to start tracking wellbeing.
          </p>
          <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]">
            Create care profile
          </Link>
        </div>
      </section>
    );
  }

  return (
    <main className="space-y-8">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <Link href={authRoutes.dashboard} className="text-sm font-medium text-[#45785A] hover:underline">
          Dashboard
        </Link>
        <header className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Daily</p>
          <h1 className="font-display text-3xl font-medium text-[#1A2E22]">Daily Check-in for {activeProfileName}</h1>
        </header>
        {(profiles?.length ?? 0) > 1 ? (
          <div className="mt-6 flex flex-wrap gap-2">
            {profiles?.map((profile) => {
              const isActive = profile.id === resolvedProfileId;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => handleSelectProfile(profile.id)}
                  className={[
                    'rounded-full border px-4 py-2 text-sm font-semibold transition',
                    isActive
                      ? 'border-[#7BAE8A] bg-[#EBF4EE] text-[#2d6a4f]'
                      : 'border-[#e8e0d8] bg-white text-[#5c6d5f] hover:bg-[#faf7f3]',
                  ].join(' ')}
                >
                  {profile.fullName}
                </button>
              );
            })}
          </div>
        ) : null}
      </section>

      {isLoading ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          Loading check-in details...
        </section>
      ) : resolvedProfileId ? (
        <>
          <CheckinForm profileId={resolvedProfileId} elderName={activeProfileName} checkinDate={todayYmd} existing={todayRow} />

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <h2 className="font-display text-lg text-[#1A2E22]">Last 7 days</h2>
            <div className="mt-4 overflow-x-auto">
              {history.length === 0 ? (
                <div>
                  <EmptyCheckin />
                </div>
              ) : (
                <table className="w-full min-w-[860px] text-left text-sm">
                  <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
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
                  <tbody className="divide-y divide-[#E8E0D8]">
                    {history.map((item) => {
                      const feeling = getFeelingOption(item.feelingScore);

                      return (
                        <tr key={item.checkinDate} className="hover:bg-[#FDF8F4]">
                          <td className="px-5 py-4 font-medium text-[#1A2E22]">{item.checkinDate}</td>
                          <td className="px-4 py-4">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] text-xl"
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

          <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
            <h2 className="font-display text-lg text-[#1A2E22]">This month</h2>
            <p className="mt-1 text-xs text-[#8A9A8D]">Mood color per day</p>
            <div className="mt-4 grid grid-cols-7 gap-1 text-center text-[10px] font-semibold uppercase text-[#8A9A8D]">
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                <span key={day}>{day}</span>
              ))}
            </div>
            <div className="mt-1 grid grid-cols-7 gap-1">
              {cells.map((day, index) => {
                if (day == null) {
                  return <span key={`empty-${index}`} className="aspect-square" />;
                }

                const ymd = formatLocalDateKey(new Date(monthStart.getFullYear(), monthStart.getMonth(), day));
                const mood = moodByDay[ymd];
                const background = mood ? moodColor(mood) : '#F3EEE8';
                const isToday = ymd === todayYmd;

                return (
                  <div
                    key={ymd}
                    title={mood ? `${day}: ${mood}` : `${day}`}
                    className={`flex aspect-square items-center justify-center rounded-lg text-xs font-semibold text-[#1A2E22] ${isToday ? 'ring-2 ring-[#7BAE8A]' : ''}`}
                    style={{ backgroundColor: mood ? `${background}55` : background }}
                  >
                    {day}
                  </div>
                );
              })}
            </div>
          </section>
        </>
      ) : null}
    </main>
  );
}
