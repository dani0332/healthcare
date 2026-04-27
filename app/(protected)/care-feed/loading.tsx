import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

export default function CareFeedLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-2xl px-6 py-4">
        <div className="mb-6 flex items-center justify-between">
          <div className="space-y-2">
            <SkeletonText width="70px" className="h-3" />
            <SkeletonText width="220px" className="h-8" />
          </div>
          <Skeleton className="h-9 w-28 rounded-full" />
        </div>

        <SkeletonCard className="mb-4 border-l-4 border-l-[#F2A97E]">
          <div className="space-y-3">
            <SkeletonText width="110px" className="h-4" />
            <SkeletonText width="100%" className="h-4" />
            <SkeletonText width="85%" className="h-4" />
            <SkeletonText width="90px" className="h-3 bg-[#E8E0D8]/55" />
          </div>
        </SkeletonCard>

        <div className="rounded-2xl border border-[#E8E0D8] bg-white">
          {[1, 2, 3].map((i) => (
            <div key={i} className="border-b border-[#F0EAE4] p-4 last:border-b-0">
              <div className="flex items-start gap-3">
                <Skeleton className="h-8 w-8 shrink-0 rounded-full" />
                <div className="min-w-0 flex-1 space-y-2">
                  <SkeletonText width="120px" className="h-4" />
                  <SkeletonText width="100%" className="h-4" />
                  <SkeletonText width="78%" className="h-4" />
                  <SkeletonText width="80px" className="h-3 bg-[#E8E0D8]/55" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
