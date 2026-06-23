'use client';

import Link from 'next/link';
import { TodoForm } from '@/components/todos/todo-form';
import { todoRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function NewTodoPage() {
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const { data: profiles, isLoading, isError } = useGetProfilesQuery(undefined, {
    skip: !authInitialized || !isAuthenticated,
  });
  const resolvedProfileId = activeProfileId && profiles?.some((profile) => profile.id === activeProfileId)
    ? activeProfileId
    : profiles?.[0]?.id ?? null;
  const resolvedProfileName = activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  return (
    <main className="mx-auto w-full max-w-3xl pb-12">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
      <h1 className="mt-2 font-display text-3xl font-medium text-[#1A2E22]">Add task</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">Coordinate the next care task and keep everyone aligned.</p>

      <section className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
        <div className="mb-8 h-1 w-16 rounded-full bg-[#F2A97E]" />
        {resolvedProfileId ? (
          <TodoForm mode="create" profileId={resolvedProfileId} profileName={resolvedProfileName} />
        ) : isError ? (
          <p className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] p-4 text-sm text-[#7a3d32]">We could not load the active care profile. Please return to tasks and try again.</p>
        ) : (
          <p className="text-sm text-[#5C6D5F]">{isLoading ? 'Loading the active profile...' : 'Preparing your care profile...'}</p>
        )}
      </section>

      <p className="mt-8 text-center text-sm text-[#5C6D5F]">
        <Link href={todoRoutes.list} className="font-medium text-[#45785A] underline-offset-2 hover:underline">Back to tasks</Link>
      </p>
    </main>
  );
}
