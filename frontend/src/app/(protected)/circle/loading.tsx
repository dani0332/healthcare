function SkeletonBox({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#e8e0d8] ${className}`} />;
}

export default function CircleLoading() {
  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <SkeletonBox className="h-3 w-24" />
        <SkeletonBox className="mt-3 h-9 w-64" />
        <SkeletonBox className="mt-3 h-4 w-full max-w-lg" />
      </section>

      <section className="rounded-[1.75rem] border border-[#3B6B4E]/25 bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <SkeletonBox className="mb-8 h-1 w-16" />
        <SkeletonBox className="h-5 w-28" />
        <div className="mt-4 space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-3">
              <SkeletonBox className="h-5 w-40" />
              <SkeletonBox className="mt-2 h-4 w-56" />
            </div>
          ))}
        </div>
        <div className="mt-10 border-t border-[#3B6B4E]/20 pt-8">
          <SkeletonBox className="h-5 w-36" />
          <SkeletonBox className="mt-3 h-4 w-80 max-w-full" />
          <SkeletonBox className="mt-6 h-11 w-full" />
        </div>
      </section>
    </main>
  );
}
