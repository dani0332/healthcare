import { Skeleton, SkeletonCard, SkeletonText, SkeletonAvatar, SkeletonBadge } from '@/components/ui/skeleton'

export default function DashboardLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-2">
            <SkeletonText width="120px" className="h-3" />
            <SkeletonText width="200px" className="h-8" />
            <SkeletonText width="280px" className="h-4" />
          </div>
          <Skeleton className="h-10 w-32 rounded-2xl" />
        </div>

        <div className="grid gap-8 lg:grid-cols-3">
          {/* Left column — profile cards */}
          <div className="space-y-6 lg:col-span-2">
            {[1, 2].map((i) => (
              <SkeletonCard key={i}>
                {/* Profile header */}
                <div className="flex items-start gap-4">
                  <SkeletonAvatar size="lg" />
                  <div className="flex-1 space-y-2">
                    <SkeletonText width="160px" className="h-6" />
                    <div className="flex gap-2">
                      <SkeletonText width="60px" className="h-4" />
                      <SkeletonBadge className="h-4 w-16" />
                    </div>
                    <div className="flex gap-2">
                      <SkeletonBadge />
                      <SkeletonBadge />
                      <SkeletonBadge />
                    </div>
                  </div>
                </div>

                {/* Medication strip */}
                <div className="mt-5 rounded-xl border border-[#E8E0D8] p-4">
                  <div className="flex items-center justify-between">
                    <SkeletonText width="140px" className="h-4" />
                  <SkeletonText width="80px" className="h-4" />
                  </div>
                  <Skeleton className="mt-3 h-2 w-full rounded-full" />
                </div>

                {/* Vitals */}
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#E8E0D8] p-3 space-y-2">
                    <SkeletonText width="80px" className="h-3" />
                    <SkeletonText width="100px" className="h-6" />
                  </div>
                  <div className="rounded-xl border border-[#E8E0D8] p-3 space-y-2">
                    <SkeletonText width="80px" className="h-3" />
                    <SkeletonText width="100px" className="h-6" />
                  </div>
                </div>

                {/* Action pills */}
                <div className="mt-4 flex gap-2">
                  <Skeleton className="h-9 w-28 rounded-full" />
                  <Skeleton className="h-9 w-32 rounded-full" />
                  <Skeleton className="h-9 w-24 rounded-full" />
                </div>
              </SkeletonCard>
            ))}
          </div>

          {/* Right column */}
          <div className="space-y-5">
            <SkeletonCard>
              <SkeletonText width="120px" className="h-3 mb-3" />
              <SkeletonText width="180px" className="h-6" />
              <SkeletonText width="140px" className="h-4 mt-2" />
              <SkeletonText width="100px" className="h-4 mt-1" />
              <SkeletonText width="120px" className="h-4 mt-3" />
            </SkeletonCard>
            <SkeletonCard>
              <SkeletonText width="120px" className="h-3 mb-3" />
              {[1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="py-2 space-y-1">
                  <SkeletonText width="100px" className="h-4" />
                  <SkeletonText width="180px" className="h-3" />
                </div>
              ))}
            </SkeletonCard>
            <SkeletonCard>
              <SkeletonText width="80px" className="h-3 mb-3" />
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex justify-between py-1.5">
                  <SkeletonText width="140px" className="h-4" />
                  <SkeletonText width="30px" className="h-4" />
                </div>
              ))}
            </SkeletonCard>
          </div>
        </div>
      </div>
    </main>
  )
}
