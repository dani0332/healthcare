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
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Week 2 core data</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              Care profiles
            </h1>
            <p className="mt-3 max-w-2xl text-base leading-7 text-[#5c6d5f]">
              Create and manage the people you care for. Each profile keeps the health information, contacts, and photo in one secure place.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={profileRoutes.create}
              className="rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
            >
              New profile
            </Link>
            <Link
              href="/dashboard"
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Back to dashboard
            </Link>
          </div>
        </div>
      </section>

      <section className="space-y-6">
        {isLoading || isFetching ? (
          <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            Loading care profiles...
          </section>
        ) : isError ? (
          <section className="rounded-[1.75rem] border border-[#c45c4a]/30 bg-[#fdf4f2] p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            We could not load care profiles right now.
          </section>
        ) : profiles && profiles.length > 0 ? (
          <section className={profileGridClassName}>
            {profiles.map((profile) => (
              <ProfileCard key={profile.id} profile={profile} />
            ))}
          </section>
        ) : (
          <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <div className="rounded-[1.35rem] border border-dashed border-[#e6ddd3] bg-[#fbf8f4] p-6">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">No profiles yet</p>
              <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1a2e22]">
                Add your first care profile
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-7 text-[#5c6d5f]">
                Start with the person you support most often. You can add more profiles later and switch between them from the sidebar.
              </p>
              <Link
                href={profileRoutes.create}
                className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5A]"
              >
                Create profile
              </Link>
            </div>
          </section>
        )}
      </section>

      <section className="grid gap-4 xl:grid-cols-3">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profile snapshot</p>
          <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Your care workspace
          </h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-3 xl:grid-cols-1">
            <div className="rounded-[1.35rem] bg-[#fbf8f4] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Profiles</p>
              <p className="mt-2 text-2xl font-semibold text-[#1a2e22]">{profileCount}</p>
            </div>
            <div className="rounded-[1.35rem] bg-[#fbf8f4] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Access</p>
              <p className="mt-2 text-base font-semibold text-[#1a2e22]">Owner-checked</p>
            </div>
            <div className="rounded-[1.35rem] bg-[#fbf8f4] p-4">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Storage</p>
              <p className="mt-2 text-base font-semibold text-[#1a2e22]">Cloudinary ready</p>
            </div>
          </div>
        </article>

        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-[#fdfaf7] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Tips</p>
          <ul className="mt-4 space-y-3 text-sm leading-7 text-[#5c6d5f]">
            <li className="rounded-2xl bg-white px-4 py-3">Keep the active profile set to the person you are currently managing.</li>
            <li className="rounded-2xl bg-white px-4 py-3">Upload a device photo to make the profile easier to identify in the sidebar.</li>
            <li className="rounded-2xl bg-white px-4 py-3">Use the detail page to review emergency and insurance information in one place.</li>
          </ul>
        </article>

        <article className="rounded-[1.75rem] border border-[#7BAE8A]/20 bg-[#EBF4EE] p-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Quick action</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium tracking-[-0.03em] text-[#1a2e22]">
            Add another profile
          </h3>
          <p className="mt-3 text-sm leading-7 text-[#1a2e22]">
            If you care for more than one person, create another profile and switch from the sidebar without losing context.
          </p>
          <Link
            href={profileRoutes.create}
            className="mt-5 inline-flex rounded-full bg-[#1a2e22] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#274131]"
          >
            New profile
          </Link>
        </article>
      </section>
    </div>
  );
}
