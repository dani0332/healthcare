import {
  SkeletonAnnounce,
  SkeletonCard,
  SkeletonList,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the caregiver guide page, shaped like what replaces it. */
export default function ResourcesLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading the caregiver guide" />
      <SkeletonPageHeader withAction={false} />
      <SkeletonCard rows={2} />
      <SkeletonList count={6} withAvatar={false} />
    </div>
  );
}
