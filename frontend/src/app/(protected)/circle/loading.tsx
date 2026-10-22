import {
  SkeletonAnnounce,
  SkeletonList,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the care circle page, shaped like what replaces it. */
export default function CircleLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading the care circle" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={3} />
      <SkeletonList count={4} withAvatar={true} />
    </div>
  );
}
