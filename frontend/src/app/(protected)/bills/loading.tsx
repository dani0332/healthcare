function SkeletonBox({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#e8e0d8] ${className}`} />;
}

export default function BillsLoading() {
  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <SkeletonBox className="h-3 w-20" />
        <SkeletonBox className="mt-3 h-9 w-56" />
        <SkeletonBox className="mt-3 h-4 w-full max-w-lg" />
      </section>

      <section className="rounded-[1.75rem] border border-[#7BAE8A]/25 bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <div className="mb-6 flex items-center justify-between gap-4">
          <SkeletonBox className="h-1 w-16" />
          <SkeletonBox className="h-10 w-24" />
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="rounded-xl border border-[#e8e0d8] bg-white px-4 py-4">
              <SkeletonBox className="h-3 w-24" />
              <SkeletonBox className="mt-3 h-8 w-20" />
              <SkeletonBox className="mt-3 h-3 w-32" />
            </div>
          ))}
        </div>

        <div className="mt-10 rounded-xl border border-[#7BAE8A]/20 bg-white/90 p-5">
          <SkeletonBox className="h-5 w-28" />
          <SkeletonBox className="mt-3 h-4 w-64" />
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <SkeletonBox className="h-11 w-full" />
            <SkeletonBox className="h-11 w-full" />
          </div>
          <SkeletonBox className="mt-5 h-11 w-full" />
        </div>

        <div className="mt-10 space-y-4">
          {[0, 1, 2].map((item) => (
            <div key={item} className="rounded-xl border border-[#e8e0d8] bg-white px-4 py-4">
              <SkeletonBox className="h-5 w-40" />
              <SkeletonBox className="mt-3 h-4 w-24" />
              <SkeletonBox className="mt-2 h-4 w-32" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
