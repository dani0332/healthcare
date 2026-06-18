function SkeletonBox({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-xl bg-[#e8e0d8] ${className}`} />;
}

export default function ContactsLoading() {
  return (
    <main className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <SkeletonBox className="h-3 w-24" />
        <SkeletonBox className="mt-3 h-9 w-40" />
        <SkeletonBox className="mt-3 h-4 w-full max-w-md" />
      </section>

      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="mb-5 flex flex-wrap gap-2">
          {[0, 1, 2, 3, 4].map((item) => (
            <SkeletonBox key={item} className="h-8 w-20 rounded-full" />
          ))}
        </div>
        <div className="space-y-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="rounded-2xl border border-[#E8E0D8] bg-white p-5">
              <SkeletonBox className="h-6 w-48" />
              <SkeletonBox className="mt-2 h-4 w-64 max-w-full" />
              <SkeletonBox className="mt-2 h-4 w-32" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
