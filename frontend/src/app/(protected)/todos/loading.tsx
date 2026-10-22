import {
  SkeletonAnnounce,
  SkeletonCardGrid,
  SkeletonFilterChips,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the care tasks page, shaped like what replaces it. */
export default function TodosLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading care tasks" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={4} />
      <SkeletonFilterChips count={5} />
      <SkeletonCardGrid count={4} />
    </div>
  );
}
