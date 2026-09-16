'use client';

import Link from 'next/link';
import { ProfileCard } from '@/components/profiles/profile-card';
import { profileRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';

export default function ProfilesPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const { data: profiles, isLoading, isFetching, isError } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });
  const profileCount = profiles?.length ?? 0;
  const profileGridClassName = profileCount > 1 ? 'grid gap-4 md:grid-cols-2 2xl:grid-cols-3' : 'grid gap-4';

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              Care Profiles
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5c6d5f]">
              Create and manage the people you care for. Each profile keeps the health information, contacts, and photo in one secure place.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={profileRoutes.create}
              className="rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
            >
              New profile
            </Link>
            <Link
              href="/dashboard"
              className="rounded-lg border border-[#DCE8E0] px-4 py-2.5 text-sm font-semibold text-[#5C6D5F] transition hover:border-[#8CBD99] hover:bg-[#F4F8F5]"
            >
              Back to dashboard
            </Link>
          </div>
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
              <ProfileCard key={profile.id} profile={profile} />
            ))}
          </section>
        ) : (
          <section className="rounded-2xl border border-[#DCE8E0] bg-white p-6">
            <div className="rounded-xl border border-dashed border-[#D7E5DA] bg-[#F7FBF8] p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">No profiles yet</p>
              <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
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

      <section className="grid gap-4 xl:grid-cols-3">
        <article className="rounded-2xl border border-[#DCE8E0] bg-white p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Overview</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Your care summary
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
            <div className="rounded-xl border border-[#E5EEE8] bg-[#F7FBF8] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Profiles</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{profileCount}</p>
            </div>
            <div className="rounded-xl border border-[#E5EEE8] bg-[#F7FBF8] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Access</p>
              <p className="mt-2 text-base font-semibold text-[#1a2e22]">Private</p>
            </div>
            <div className="rounded-xl border border-[#E5EEE8] bg-[#F7FBF8] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Storage</p>
              <p className="mt-2 text-base font-semibold text-[#1a2e22]">Photos enabled</p>
            </div>
          </div>
        </article>

        <article className="rounded-2xl border border-[#DCE8E0] bg-[#F7FBF8] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Tips</p>
          <ul className="mt-4 space-y-3 text-sm leading-7 text-[#5c6d5f]">
            <li className="rounded-xl border border-[#E5EEE8] bg-white px-4 py-3">Keep the active profile set to the person you are currently managing.</li>
            <li className="rounded-xl border border-[#E5EEE8] bg-white px-4 py-3">Upload a device photo to make the profile easier to identify in the sidebar.</li>
            <li className="rounded-xl border border-[#E5EEE8] bg-white px-4 py-3">Use the detail page to review emergency and insurance information in one place.</li>
          </ul>
        </article>

        <article className="rounded-[1.75rem] border border-[#3B6B4E]/20 bg-[#EBF4EE] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Quick action</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Add another profile
          </h3>
          <p className="mt-3 text-sm leading-7 text-[#1a2e22]">
            If you care for more than one person, create another profile and switch from the sidebar without losing context.
          </p>
          <Link
            href={profileRoutes.create}
            className="mt-5 inline-flex rounded-lg bg-[#108135] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
          >
            New profile
          </Link>
        </article>
      </section>
    </div>
  );
}
