import {
  SkeletonAnnounce,
  SkeletonCardGrid,
  SkeletonFilterChips,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the appointments page, shaped like what replaces it. */
export default function AppointmentsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading appointments" />
      <SkeletonPageHeader />
      <SkeletonFilterChips count={3} />
      <SkeletonCardGrid count={4} />
    </div>
  );
}
