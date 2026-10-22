import {
  SkeletonAnnounce,
  SkeletonCardGrid,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the care profiles page, shaped like what replaces it. */
export default function ProfilesLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading care profiles" />
      <SkeletonPageHeader />
      <SkeletonCardGrid count={2} />
    </div>
  );
}
