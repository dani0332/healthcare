function Skeleton({ className }: { className: string }) {
  return <div className={`animate-pulse bg-[#E8E0D8] ${className}`} />;
}

export default function DashboardLoading() {
  return (
    <div className="mx-auto w-full max-w-7xl space-y-[14px]">
      <section className="overflow-hidden rounded-2xl bg-[#1A2E22]">
        <div className="px-6 pb-5 pt-5">
          <Skeleton className="h-3 w-52 rounded-full bg-white/15" />
          <Skeleton className="mt-3 h-14 w-64 rounded-xl bg-white/15" />
          <Skeleton className="mt-3 h-4 w-72 rounded-full bg-white/15" />
        </div>
        <div className="border-t border-white/10 bg-[#14251B] px-4 py-3">
          <div className="flex gap-2">
            {[1, 2, 3].map((item) => (
              <Skeleton key={item} className="h-10 w-36 rounded-full bg-white/15" />
            ))}
          </div>
        </div>
        <div className="rounded-b-2xl border border-t-0 border-[#E2DAD2] bg-white">
          {[1, 2, 3, 4].map((item) => (
            <div key={item} className="flex gap-4 border-b border-[#F0EAE4] px-[18px] py-[13px] last:border-b-0">
              <Skeleton className="h-[38px] w-[38px] rounded-[10px]" />
              <div className="flex-1">
                <Skeleton className="h-4 w-52 rounded-full" />
                <Skeleton className="mt-2 h-3 w-28 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="grid grid-cols-2 gap-[8px] sm:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <Skeleton key={item} className="h-14 rounded-[12px]" />
        ))}
      </section>
      <section className="grid gap-[14px] lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Skeleton className="h-64 rounded-[14px]" />
        <Skeleton className="h-64 rounded-[14px]" />
      </section>
    </div>
  );
}
