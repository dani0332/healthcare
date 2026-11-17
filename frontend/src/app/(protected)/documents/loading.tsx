import {
  SkeletonAnnounce,
  SkeletonList,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the documents page, shaped like what replaces it. */
export default function DocumentsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading documents" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={3} />
      <SkeletonList count={4} withAvatar={false} />
    </div>
  );
}
