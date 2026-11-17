import {
  SkeletonAnnounce,
  SkeletonFilterChips,
  SkeletonList,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the search page, shaped like what replaces it. */
export default function SearchLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading search" />
      <SkeletonPageHeader withAction={false} />
      <SkeletonFilterChips count={5} />
      <SkeletonList count={6} withAvatar={false} />
    </div>
  );
}
