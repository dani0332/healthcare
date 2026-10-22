import {
  SkeletonAnnounce,
  SkeletonFilterChips,
  SkeletonForm,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the settings page, shaped like what replaces it. */
export default function SettingsLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading settings" />
      <SkeletonPageHeader withAction={false} />
      <SkeletonFilterChips count={4} />
      <SkeletonForm fields={6} />
    </div>
  );
}
