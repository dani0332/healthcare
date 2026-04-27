import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

export default function DocumentsLoading() {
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

        <Skeleton className="mb-4 h-10 w-full rounded-xl border border-[#E8E0D8] bg-white" />

        <SkeletonCard className="p-0">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="flex items-center gap-3 border-b border-[#F0EAE4] px-4 py-3 last:border-b-0">
              <Skeleton className="h-9 w-9 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-2">
                <SkeletonText width="190px" className="h-4" />
                <SkeletonText width="140px" className="h-3 bg-[#E8E0D8]/55" />
              </div>
              <Skeleton className="h-8 w-20 rounded-lg" />
            </div>
          ))}
        </SkeletonCard>
      </div>
    </main>
  );
}
