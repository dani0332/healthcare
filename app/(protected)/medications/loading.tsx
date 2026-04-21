import { Skeleton, SkeletonCard, SkeletonText, SkeletonBadge } from '@/components/ui/skeleton'

export default function MedicationsLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        {/* Header */}
        <div className="mt-6 flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <SkeletonText width="60px" className="h-3" />
            <SkeletonText width="220px" className="h-8" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-10 w-40 rounded-2xl" />
            <Skeleton className="h-10 w-36 rounded-2xl" />
          </div>
        </div>

        {/* Medication cards */}
        <div className="mt-8 space-y-4">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonCard key={i}>
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 space-y-2">
                  <SkeletonText width="180px" className="h-6" />
                  <SkeletonText width="140px" className="h-4" />
                  <SkeletonText width="160px" className="h-4" />
                  <SkeletonBadge className="mt-1" />
                </div>
                <div className="flex gap-2">
                  <Skeleton className="h-8 w-28 rounded-full" />
                  <Skeleton className="h-8 w-16 rounded-full" />
                </div>
              </div>
            </SkeletonCard>
          ))}
        </div>
      </div>
    </main>
  )
}
