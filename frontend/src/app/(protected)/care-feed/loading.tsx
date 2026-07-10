function SkeletonBox({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#e8e0d8] ${className}`} />;
}

export default function CareFeedLoading() {
  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <SkeletonBox className="h-3 w-24" />
        <SkeletonBox className="mt-3 h-9 w-56" />
        <SkeletonBox className="mt-3 h-4 w-full max-w-lg" />
      </section>

      <section className="rounded-[1.75rem] border border-[#3B6B4E]/25 bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <div className="mb-6 flex items-start justify-between gap-3">
          <div>
            <SkeletonBox className="h-7 w-32" />
            <SkeletonBox className="mt-3 h-4 w-80 max-w-full" />
          </div>
          <SkeletonBox className="h-10 w-10 rounded-full" />
        </div>

        <div className="mb-6 rounded-xl border border-[#E8E0D8] bg-white p-4">
          <div className="flex items-start gap-3">
            <SkeletonBox className="h-9 w-9 rounded-full" />
            <div className="flex-1">
              <SkeletonBox className="h-24 w-full" />
              <div className="mt-3 flex justify-end">
                <SkeletonBox className="h-9 w-20" />
              </div>
            </div>
          </div>
        </div>

        <div className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="rounded-xl border border-[#E8E0D8] bg-white p-4">
              <div className="flex items-start gap-3">
                <SkeletonBox className="h-9 w-9 rounded-full" />
                <div className="min-w-0 flex-1">
                  <SkeletonBox className="h-4 w-40" />
                  <SkeletonBox className="mt-3 h-4 w-full" />
                  <SkeletonBox className="mt-2 h-4 w-3/4" />
                  <SkeletonBox className="mt-4 h-3 w-28" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
