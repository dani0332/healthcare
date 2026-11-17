import {
  SkeletonAnnounce,
  SkeletonCardGrid,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the symptoms page, shaped like what replaces it. */
export default function SymptomsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading symptoms" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={3} />
      <SkeletonCardGrid count={4} />
    </div>
  );
}
