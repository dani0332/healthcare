'use client';

import Link from 'next/link';
import { ProfileCard } from '@/components/profiles/profile-card';
import { AddProfileLink } from '@/components/profiles/add-profile-gate';
import { profileRoutes } from '@/lib/routes';
import { toast } from 'sonner';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetUserPreferencesQuery, useUpdateUserPreferencesMutation } from '@/store/api/usersApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';

export default function ProfilesPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { data: profiles, isLoading, isFetching, isError } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });
  const profileCount = profiles?.length ?? 0;
  /*
    The summary counts what the plan is actually holding.

    An archived profile is still listed above — it is still theirs and still readable — but
    it does not spend a profile allowance, so counting it here would contradict both the
    Settings usage panel and the number the server enforces against. "2" beside four cards
    needs the second line to explain it, which is why the archived count is shown rather
    than quietly subtracted.
  */
  const archivedCount = (profiles ?? []).filter((profile) => profile.isArchived).length;
  const activeProfileCount = profileCount - archivedCount;

  // Only worth offering with more than one profile; with a single profile there is nothing
  // to choose between and the control would be noise.
  const { data: preferences } = useGetUserPreferencesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });
  const [updatePreferences, { isLoading: isSavingDefault }] = useUpdateUserPreferencesMutation();
  const defaultProfileId = preferences?.defaultProfileId ?? null;

  async function handleMakeDefault(profileId: string) {
    try {
      await updatePreferences({ defaultProfileId: profileId }).unwrap();
      toast.success('Welluna will open on this profile from now on.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not set the default profile.'));
    }
  }
  const profileGridClassName = 'grid gap-4 md:grid-cols-2 2xl:grid-cols-3';

  return (
    <div className="space-y-6">
      <section className="">
        <div className="flex flex-wrap items-start justify-between gap-5">
          <div>
            <h1 id="locked-medications-title" className="page-title">Care Profiles</h1>
            <p className="mt-2 text-lg leading-7 text-[#789087]">Manage the people you care for and keep their health information organized.</p>
          </div>
          <AddProfileLink className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#108135] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0B722F]">
            + New profile
          </AddProfileLink>
        </div>
      </section>

      <section className="space-y-6">
        {isLoading || isFetching ? (
          <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6 text-sm text-[#5C6D5F]">
            Loading care profiles...
          </section>
        ) : isError ? (
          <section className="rounded-2xl border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336]">
            We could not load care profiles right now.
          </section>
        ) : profiles && profiles.length > 0 ? (
          <section className={profileGridClassName}>
            {profiles.map((profile) => (
              <ProfileCard
                key={profile.id}
                profile={profile}
                isDefault={profile.id === defaultProfileId}
                onMakeDefault={activeProfileCount > 1 ? handleMakeDefault : undefined}
                isSavingDefault={isSavingDefault}
              />
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6">
            <div className="rounded-xl border border-dashed border-[#D7E5DA] bg-[#F7FBF8] p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">No profiles yet</p>
              <h2 className="mt-2 font-display text-2xl text-[#1a2e22]">
                Add your first care profile
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                Start with the person you support most often. You can add more profiles later and switch between them from the sidebar.
              </p>
              <Link
                href={profileRoutes.create}
                className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
              >
                Create profile
              </Link>
            </div>
          </section>
        )}
      </section>

      <section className="grid gap-4">
        <article className="rounded-2xl border border-[#DCE8E0] bg-white p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Overview</p>
          <h2 className="mt-2 font-display text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Your care summary
          </h2>
          {/* "Access: Private" and "Storage: Photos enabled" sat here as fixed text. Neither
              reflected a setting and neither could be changed, so the honest question the
              client asked about them — what are they, and can photos be turned off? — had no
              answer. Removed rather than left reading like configuration. The profile count
              is real, so it stays. */}
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E5EEE8] bg-[#F7FBF8] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#789087]">Profiles</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{activeProfileCount}</p>
              {archivedCount > 0 ? (
                <p className="mt-1 text-xs text-[#789087]">
                  plus {archivedCount} archived, kept in full
                </p>
              ) : null}
            </div>
          </div>
        </article>
      </section>
    </div>
  );
}
