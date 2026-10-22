import {
  SkeletonAnnounce,
  SkeletonForm,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the daily check-in page, shaped like what replaces it. */
export default function CheckinLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading the daily check-in" />
      <SkeletonPageHeader />
      <SkeletonForm fields={6} />
    </div>
  );
}
