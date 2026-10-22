import { Skeleton, SkeletonAnnounce } from '@/components/shared/skeleton';

/**
 * Placeholder for the dashboard, shaped like the four cards that replace it.
 *
 * The previous version of this file mirrored the older dashboard — a dark greeting panel,
 * a list of status rows, a strip of quick actions — none of which the page renders any
 * more. A skeleton that does not match what arrives makes the page look like it changes
 * design as it finishes loading, which is worse than showing nothing.
 */
export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <SkeletonAnnounce label="Loading your dashboard" />

      <div>
        <Skeleton className="h-9 w-56" />
        <Skeleton className="mt-3 h-5 w-full max-w-sm" />
      </div>

      <section className="grid gap-6 2xl:grid-cols-10">
        {/* Today's Summary and Last Vitals share the first row; Appointments and
            Medications & Care Tasks the second, at the same widths as the real cards. */}
        <div className="rounded-2xl border border-[#DDEBE2] bg-[#F7FCF9] p-4 sm:p-6 2xl:col-span-5">
          <Skeleton className="h-7 w-48" />
          <div className="mt-6 grid gap-6 pt-5 md:grid-cols-2">
            <div>
              <Skeleton className="h-5 w-full max-w-[18rem]" />
              <Skeleton className="mt-4 h-4 w-40" />
              <Skeleton className="mt-2 h-4 w-36" />
            </div>
            <div>
              <Skeleton className="h-5 w-32" />
              <Skeleton className="mt-5 h-10 w-full" />
              <Skeleton className="mt-5 h-10 w-full" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-6 2xl:col-span-5">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="mt-6 h-24 w-full" />
          <Skeleton className="mt-4 h-10 w-full" />
        </div>

        <div className="flex flex-col rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-6 2xl:col-span-4">
          <Skeleton className="h-6 w-52" />
          <div className="mt-6 space-y-4">
            {[0, 1, 2].map((item) => (
              <Skeleton key={item} className="h-28 w-full rounded-xl" />
            ))}
          </div>
          <Skeleton className="mt-6 h-12 w-full" />
        </div>

        <div className="flex flex-col rounded-2xl border border-[#E5E7EB] bg-white p-4 sm:p-6 2xl:col-span-6">
          <Skeleton className="h-6 w-64" />
          <div className="mt-5 space-y-2">
            {[0, 1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-16 w-full rounded-lg" />
            ))}
          </div>
          <Skeleton className="mt-6 h-12 w-full" />
        </div>
      </section>
    </div>
  );
}
