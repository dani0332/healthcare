import {
  SkeletonAnnounce,
  SkeletonCard,
  SkeletonFilterChips,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the reports page, shaped like what replaces it. */
export default function ReportLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading reports" />
      <SkeletonPageHeader />
      <SkeletonFilterChips count={3} />
      <SkeletonCard rows={5} />
    </div>
  );
}
