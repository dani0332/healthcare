import {
  SkeletonAnnounce,
  SkeletonList,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the messages page, shaped like what replaces it. */
export default function MessagesLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading messages" />
      <SkeletonPageHeader />
      <SkeletonList count={6} withAvatar={true} />
    </div>
  );
}
