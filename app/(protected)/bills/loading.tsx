import { Skeleton, SkeletonCard, SkeletonText } from '@/components/ui/skeleton'

export default function BillsLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-2xl px-4 sm:px-6">
        {/* Header */}
        <div className="mt-6 flex flex-wrap items-start justify-between gap-4 mb-8">
          <div className="space-y-2">
            <SkeletonText width="60px" className="h-3" />
            <SkeletonText width="200px" className="h-8" />
          </div>
          <Skeleton className="h-10 w-28 rounded-2xl" />
        </div>

        {/* Stat cards */}
        <div className="grid grid-cols-3 gap-4 mb-8">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i}>
              <SkeletonText width="60px" className="h-3 mb-2" />
              <SkeletonText width="40px" className="h-8" />
              <SkeletonText width="80px" className="h-3 mt-1" />
            </SkeletonCard>
          ))}
        </div>

        {/* Bill lists */}
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <SkeletonCard key={i}>
              <SkeletonText width="100px" className="h-4 mb-4" />
              <div className="space-y-3">
                {[1, 2].map((j) => (
                  <div key={j} className="flex items-center justify-between">
                    <div className="space-y-1">
                      <SkeletonText width="160px" className="h-4" />
                      <SkeletonText width="100px" className="h-3" />
                    </div>
                    <SkeletonText width="60px" className="h-5" />
                  </div>
                ))}
              </div>
            </SkeletonCard>
          ))}
        </div>
      </div>
    </main>
  )
}
