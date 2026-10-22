import {
  SkeletonAnnounce,
  SkeletonForm,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the invitation form page, shaped like what replaces it. */
export default function InviteCaregiverLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading the invitation form" />
      <SkeletonPageHeader withAction={false} />
      <SkeletonForm fields={6} />
    </div>
  );
}
