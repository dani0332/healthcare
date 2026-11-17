import {
  SkeletonAnnounce,
  SkeletonFilterChips,
  SkeletonList,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the contacts page, shaped like what replaces it. */
export default function ContactsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading contacts" />
      <SkeletonPageHeader />
      <SkeletonFilterChips count={4} />
      <SkeletonList count={6} withAvatar={true} />
    </div>
  );
}
