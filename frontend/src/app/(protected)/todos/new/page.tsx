'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SkeletonAnnounce, SkeletonForm } from '@/components/shared/skeleton';
import { TodoForm } from '@/components/todos/todo-form';
import { todoRoutes } from '@/lib/routes';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthInitialized, selectIsAuthenticated } from '@/store/slices/authSlice';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';

export default function NewTodoPage() {
  const router = useRouter();
  const authInitialized = useAppSelector(selectAuthInitialized);
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const {
    data: profiles,
    isLoading,
    isError,
  } = useGetProfilesQuery(undefined, { skip: !authInitialized || !isAuthenticated });

  const resolvedProfileId =
    activeProfileId && profiles?.some((profile) => profile.id === activeProfileId)
      ? activeProfileId
      : (profiles?.[0]?.id ?? null);
  const resolvedProfileName =
    activeProfile?.label ?? profiles?.find((profile) => profile.id === resolvedProfileId)?.fullName ?? null;

  return (
    <main className="mx-auto w-full max-w-4xl pb-12 font-[family-name:var(--font-inter),ui-sans-serif,system-ui,sans-serif]">
      <header>
        <h1 className="text-[32px] font-bold leading-[1.15] tracking-[-0.025em] text-[#1A2E22] sm:text-[36px]">Add task</h1>
        <p className="mt-2 text-base leading-7 text-[#748A80] sm:text-[18px]">
          Coordinate the next care task and keep everyone aligned
        </p>
      </header>

      <div className="mt-7">
        {resolvedProfileId ? (
          <TodoForm
            mode="create"
            profileId={resolvedProfileId}
            profileName={resolvedProfileName}
            // Cancel returns to the list rather than doing nothing, which is what an
            // undefined handler amounted to before.
            onSaved={() => router.push(todoRoutes.list)}
          />
        ) : isError ? (
          <p className="rounded-xl border border-[#F4B8C0] bg-[#FFF0F2] p-4 text-sm text-[#A9293D]">
            We could not load the active care profile. Please return to tasks and try again.
          </p>
        ) : (
          <>
            <SkeletonAnnounce label={isLoading ? 'Loading the active profile' : 'Preparing your care profile'} />
            <SkeletonForm fields={6} />
          </>
        )}
      </div>

      <p className="mt-8 text-center text-sm text-[#5C6D5F]">
        <Link href={todoRoutes.list} className="font-medium text-[#315C42] underline-offset-2 hover:underline">
          Back to tasks
        </Link>
      </p>
    </main>
  );
}
