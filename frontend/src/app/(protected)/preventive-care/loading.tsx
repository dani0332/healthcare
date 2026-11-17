import {
  SkeletonAnnounce,
  SkeletonCardGrid,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the preventive care page, shaped like what replaces it. */
export default function PreventiveCareLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading preventive care" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={3} />
      <SkeletonCardGrid count={4} />
    </div>
  );
}
