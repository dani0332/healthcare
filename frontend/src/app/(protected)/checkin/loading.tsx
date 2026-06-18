function SkeletonBox({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#e8e0d8] ${className}`} />;
}

export default function CheckinLoading() {
  return (
    <main className="space-y-8">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <SkeletonBox className="h-4 w-20" />
        <SkeletonBox className="mt-4 h-9 w-72 max-w-full" />
      </section>

      <section className="space-y-8 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
        {[0, 1, 2, 3].map((item) => (
          <div key={item}>
            <SkeletonBox className="h-5 w-56" />
            <div className="mt-4 flex flex-wrap gap-3">
              {[0, 1, 2, 3, 4].map((pill) => (
                <SkeletonBox key={pill} className="h-12 w-16" />
              ))}
            </div>
          </div>
        ))}
        <SkeletonBox className="h-28 w-full" />
        <SkeletonBox className="h-12 w-full" />
      </section>
    </main>
  );
}
