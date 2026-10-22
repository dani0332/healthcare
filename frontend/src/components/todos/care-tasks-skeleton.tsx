import {
  SkeletonAnnounce,
  SkeletonCardGrid,
  SkeletonFilterChips,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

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
      <SkeletonStatTiles />
      <div className="mt-6">
        <SkeletonFilterChips count={5} />
      </div>
      <div className="mt-6">
        <SkeletonCardGrid count={4} />
      </div>
    </div>
  );
}
