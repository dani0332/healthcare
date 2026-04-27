import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

export default function CircleLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        <div className="mb-6 flex items-start justify-between gap-4">
          <div className="space-y-2">
            <SkeletonText width="70px" className="h-3" />
            <SkeletonText width="220px" className="h-8" />
          </div>
          <Skeleton className="h-10 w-32 rounded-2xl" />
        </div>

        <SkeletonCard>
          <SkeletonText width="140px" className="h-4 mb-4" />
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-[#F0EAE4] p-3">
                <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonText width="140px" className="h-4" />
                  <SkeletonText width="95px" className="h-3 bg-[#E8E0D8]/55" />
                </div>
                <Skeleton className="h-6 w-16 rounded-full" />
              </div>
            ))}
          </div>

          <div className="my-5 border-t border-[#F0EAE4]" />

          <SkeletonText width="120px" className="h-4 mb-4" />
          <div className="space-y-3">
            {[1, 2].map((i) => (
              <div key={i} className="flex items-center gap-3 rounded-xl border border-[#F0EAE4] p-3">
                <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonText width="190px" className="h-4" />
                  <SkeletonText width="110px" className="h-3 bg-[#E8E0D8]/55" />
                </div>
                <Skeleton className="h-8 w-20 rounded-lg" />
              </div>
            ))}
          </div>
        </SkeletonCard>
      </div>
    </main>
  );
}
