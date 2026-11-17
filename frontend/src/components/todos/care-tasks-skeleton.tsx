import { SkeletonAnnounce, SkeletonCard, SkeletonList } from '@/components/shared/skeleton';

/**
 * Stands in for the task list while the profile and its tasks resolve.
 *
 * Rendered inside the page rather than from `loading.tsx`, because the tasks are fetched
 * on the client after the active profile is known — the route has already finished loading
 * by the time there is anything to wait for.
 */
export function CareTasksSkeleton() {
  return (
    <div className="mt-7">
      <SkeletonAnnounce label="Loading care tasks" />
      <div className="mt-6 space-y-6">
        <div className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
          <SkeletonCard />
          <div className="mt-5"><SkeletonList count={3} /></div>
        </div>
        <div className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
          <SkeletonCard />
          <div className="mt-5"><SkeletonList count={2} /></div>
        </div>
      </div>
    </div>
  );
}
