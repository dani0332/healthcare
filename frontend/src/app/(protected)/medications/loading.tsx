import {
  SkeletonAnnounce,
  SkeletonList,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the medications page, shaped like what replaces it. */
export default function MedicationsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading medications" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={4} />
      <SkeletonList count={5} withAvatar={false} />
    </div>
  );
}
