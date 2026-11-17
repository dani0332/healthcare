import {
  SkeletonAnnounce,
  SkeletonChart,
  SkeletonList,
  SkeletonPageHeader,
  SkeletonStatTiles,
} from '@/components/shared/skeleton';

/** Placeholder for the health vitals page, shaped like what replaces it. */
export default function VitalsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading health vitals" />
      <SkeletonPageHeader />
      <SkeletonStatTiles count={4} />
      <SkeletonChart />
      <SkeletonList count={5} withAvatar={false} />
    </div>
  );
}
