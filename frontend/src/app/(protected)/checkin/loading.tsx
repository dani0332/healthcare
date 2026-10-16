function SkeletonBox({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#E8F0EA] ${className}`} />;
}

export default function CheckinLoading() {
  return (
    <main className="space-y-6" aria-label="Loading caregiver check-in">
      <section className="rounded-2xl border border-[#DCE8E0] bg-[#F6FBF7] p-5 sm:p-7 lg:p-8">
        <div className="grid items-center gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(390px,0.88fr)] lg:gap-10">
          <div>
            <SkeletonBox className="h-3 w-32" />
            <SkeletonBox className="mt-4 h-10 w-3/4 max-w-[440px]" />
            <SkeletonBox className="mt-4 h-5 w-full max-w-[520px]" />
          </div>
          <div className="border-t border-[#DCE8E0] pt-5 lg:border-l lg:border-t-0 lg:pl-10 lg:pt-0">
            <SkeletonBox className="h-6 w-56" />
            <div className="mt-4 grid grid-cols-5 gap-2.5">
              {[0, 1, 2, 3, 4].map((item) => <SkeletonBox key={item} className="aspect-square w-full" />)}
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        {[0, 1, 2].map((card) => (
          <section key={card} className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
            <SkeletonBox className="h-12 w-12 rounded-full" />
            <SkeletonBox className="mt-5 h-6 w-3/4" />
            <SkeletonBox className="mt-3 h-4 w-full" />
            <div className="mt-5 flex gap-2">
              {[0, 1, 2, 3].map((item) => <SkeletonBox key={item} className="h-10 w-16" />)}
            </div>
          </section>
        ))}
      </div>

      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <div className="flex items-start gap-4">
          <SkeletonBox className="h-12 w-12 rounded-full" />
          <div className="flex-1">
            <SkeletonBox className="h-6 w-72 max-w-full" />
            <SkeletonBox className="mt-3 h-4 w-96 max-w-full" />
          </div>
        </div>
        <SkeletonBox className="mt-5 h-28 w-full" />
        <SkeletonBox className="mt-5 h-12 w-full" />
      </section>

      <section className="rounded-2xl border border-[#DCE8E0] bg-white p-5 sm:p-6">
        <SkeletonBox className="h-6 w-32" />
        <SkeletonBox className="mt-4 h-40 w-full" />
      </section>
    </main>
  );
}
