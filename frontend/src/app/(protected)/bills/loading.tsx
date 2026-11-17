import {
  SkeletonAnnounce,
  SkeletonList,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the bills page, shaped like what replaces it. */
export default function BillsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading bills" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={3} />
      <SkeletonList count={5} withAvatar={false} />
    </div>
  );
}
