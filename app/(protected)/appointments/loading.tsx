import { Skeleton, SkeletonCard, SkeletonText } from '@/components/ui/skeleton'

export default function AppointmentsLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6 space-y-2">
          <SkeletonText width="60px" className="h-3" />
          <SkeletonText width="240px" className="h-8" />
          <SkeletonText width="300px" className="h-4" />
        </div>

        {/* Tab bar */}
        <Skeleton className="h-12 w-full rounded-2xl mb-5" />

        {/* Calendar skeleton */}
        <SkeletonCard>
          {/* Month header */}
          <div className="flex items-center justify-between mb-6">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <SkeletonText width="140px" className="h-6" />
            <Skeleton className="h-8 w-8 rounded-lg" />
          </div>

          {/* Day labels */}
          <div className="grid grid-cols-7 gap-1 mb-2">
            {[1,2,3,4,5,6,7].map((i) => (
              <SkeletonText key={i} width="100%" className="h-4" />
            ))}
          </div>

          {/* Calendar grid */}
          <div className="grid grid-cols-7 gap-1">
            {Array.from({ length: 35 }).map((_, i) => (
              <Skeleton key={i} className="h-10 rounded-lg" />
            ))}
          </div>
        </SkeletonCard>

        {/* Upcoming list */}
        <div className="mt-5 space-y-3">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i}>
              <div className="flex gap-3">
                <Skeleton className="h-12 w-12 rounded-xl shrink-0" />
                <div className="flex-1 space-y-2">
                  <SkeletonText width="200px" className="h-5" />
                  <SkeletonText width="140px" className="h-4" />
                </div>
              </div>
            </SkeletonCard>
          ))}
        </div>
      </div>
    </main>
  )
}
