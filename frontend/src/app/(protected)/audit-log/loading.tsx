import {
  SkeletonAnnounce,
  SkeletonFilterChips,
  SkeletonList,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the audit log page, shaped like what replaces it. */
export default function AuditLogLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading the audit log" />
      <SkeletonPageHeader />
      <SkeletonFilterChips count={3} />
      <SkeletonList count={8} withAvatar={false} />
    </div>
  );
}
