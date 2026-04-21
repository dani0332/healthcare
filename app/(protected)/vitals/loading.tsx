import { Skeleton, SkeletonCard, SkeletonText } from '@/components/ui/skeleton'

export default function VitalsLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6 space-y-2">
          <SkeletonText width="60px" className="h-3" />
          <SkeletonText width="200px" className="h-8" />
        </div>

        {/* Tab bar */}
        <Skeleton className="h-12 w-full rounded-2xl mb-6" />

        {/* Chart skeleton */}
        <SkeletonCard className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <SkeletonText width="140px" className="h-5" />
            <SkeletonText width="80px" className="h-4" />
          </div>
          <Skeleton className="h-48 w-full rounded-xl" />
        </SkeletonCard>

        {/* Readings list */}
        <SkeletonCard>
          <SkeletonText width="120px" className="h-5 mb-4" />
          <div className="space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="flex items-center justify-between py-2 border-b border-[#F3EEE8]">
                <div className="space-y-1">
                  <SkeletonText width="80px" className="h-5" />
                  <SkeletonText width="120px" className="h-3" />
                </div>
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
            ))}
          </div>
        </SkeletonCard>
      </div>
    </main>
  )
}
