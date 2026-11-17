import {
  SkeletonAnnounce,
  SkeletonCard,
  SkeletonPageHeader,
} from '@/components/shared/skeleton';

/** Placeholder for the emergency card page, shaped like what replaces it. */
export default function QrCardLoading() {
  return (
    <div className="space-y-6">
      <SkeletonAnnounce label="Loading the emergency card" />
      <SkeletonPageHeader withAction={false} />
      <SkeletonCard rows={4} />
    </div>
  );
}
