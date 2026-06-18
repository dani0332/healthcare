function SkeletonBox({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#e8e0d8] ${className}`} />;
}

export default function ResourcesLoading() {
  return (
    <main className="space-y-10 rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
      <div>
        <SkeletonBox className="h-8 w-64" />
        <SkeletonBox className="mt-3 h-4 w-full max-w-xl" />
      </div>

      <SkeletonBox className="h-20 w-full" />

      <div>
        <SkeletonBox className="mb-6 h-7 w-48" />
        <div className="space-y-8">
          {[0, 1, 2].map((category) => (
            <section key={category}>
              <div className="mb-4 flex items-center gap-3">
                <SkeletonBox className="h-10 w-10 rounded-full" />
                <div className="flex-1">
                  <SkeletonBox className="h-5 w-56" />
                  <SkeletonBox className="mt-2 h-3 w-full max-w-md" />
                </div>
              </div>
              <div className="space-y-3">
                {[0, 1, 2].map((item) => (
                  <SkeletonBox key={item} className="h-28 w-full" />
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
