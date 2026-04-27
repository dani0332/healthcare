import { Skeleton, SkeletonCard, SkeletonText } from "@/components/ui/skeleton";

function FieldRow() {
  return (
    <div className="space-y-2">
      <SkeletonText width="120px" className="h-3" />
      <Skeleton className="h-10 w-full rounded-xl" />
    </div>
  );
}

export default function SettingsLoading() {
  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        <div className="mb-6 space-y-2">
          <SkeletonText width="80px" className="h-3" />
          <SkeletonText width="210px" className="h-8" />
        </div>

        <div className="space-y-4">
          <SkeletonCard>
            <SkeletonText width="140px" className="h-5 mb-4" />
            <div className="space-y-4">
              <FieldRow />
              <FieldRow />
            </div>
          </SkeletonCard>

          <SkeletonCard>
            <SkeletonText width="150px" className="h-5 mb-4" />
            <div className="space-y-4">
              <FieldRow />
              <FieldRow />
            </div>
          </SkeletonCard>

          <SkeletonCard>
            <SkeletonText width="130px" className="h-5 mb-4" />
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="flex items-center justify-between rounded-xl border border-[#F0EAE4] p-3">
                  <SkeletonText width="170px" className="h-4" />
                  <Skeleton className="h-6 w-11 rounded-full" />
                </div>
              ))}
            </div>
          </SkeletonCard>

          <SkeletonCard>
            <SkeletonText width="120px" className="h-5 mb-3" />
            <SkeletonText width="70%" className="h-4 mb-4" />
            <Skeleton className="h-10 w-36 rounded-xl" />
          </SkeletonCard>

          <SkeletonCard>
            <SkeletonText width="120px" className="h-5 mb-3" />
            <SkeletonText width="75%" className="h-4 mb-4" />
            <Skeleton className="h-10 w-44 rounded-xl" />
          </SkeletonCard>
        </div>
      </div>
    </main>
  );
}
