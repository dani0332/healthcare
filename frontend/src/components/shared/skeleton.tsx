/**
 * The shared loading placeholders.
 *
 * Every `loading.tsx` used to declare its own box — `Skeleton`, `SkeletonBox`, one per file,
 * two different greys between them — and each drifted from the page it stood in for. The
 * point of a skeleton is that it has the shape of what arrives; when it does not, the page
 * appears to change layout on load. One set of primitives here, built from the same tokens
 * the real cards use, keeps them honest.
 *
 * Server components by design: a `loading.tsx` renders before any client bundle, and a
 * placeholder that needs JavaScript to appear has missed the moment it existed for.
 */

export function Skeleton({ className = '' }: { className?: string }) {
  return <div className={`animate-pulse rounded-lg bg-[#E5EDE8] ${className}`} aria-hidden />;
}

/** Title, subtitle, and the primary action most pages carry top-right. */
export function SkeletonPageHeader({ withAction = true }: { withAction?: boolean }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
      <div className="w-full max-w-md">
        <Skeleton className="h-9 w-56" />
        <Skeleton className="mt-3 h-4 w-full max-w-sm" />
      </div>
      {withAction ? <Skeleton className="h-11 w-36 shrink-0" /> : null}
    </div>
  );
}

export function SkeletonStatTiles({ count = 4 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-4">
          <Skeleton className="h-3 w-20" />
          <Skeleton className="mt-3 h-7 w-12" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonFilterChips({ count = 4 }: { count?: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      {Array.from({ length: count }, (_, index) => (
        <Skeleton key={index} className="h-10 w-24" />
      ))}
    </div>
  );
}

/** One record card: a heading, a couple of meta rows, and a footer action. */
export function SkeletonCard({ rows = 3 }: { rows?: number }) {
  return (
    <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
      <Skeleton className="h-5 w-44" />
      <Skeleton className="mt-2 h-4 w-28" />
      <div className="mt-5 space-y-3 border-t border-[#DCE8E0] pt-5">
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="h-8 w-8 shrink-0" />
            <Skeleton className="h-4 w-full max-w-[14rem]" />
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-center justify-between gap-3 border-t border-[#DCE8E0] pt-5">
        <Skeleton className="h-10 w-32" />
        <Skeleton className="h-10 w-28" />
      </div>
    </div>
  );
}

export function SkeletonCardGrid({ count = 4, rows = 3 }: { count?: number; rows?: number }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {Array.from({ length: count }, (_, index) => (
        <SkeletonCard key={index} rows={rows} />
      ))}
    </div>
  );
}

/** A list of rows inside one bordered panel, for pages that read as a table. */
export function SkeletonList({ count = 5, withAvatar = true }: { count?: number; withAvatar?: boolean }) {
  return (
    <div className="overflow-hidden rounded-xl border border-[#DCE8E0] bg-white">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex items-center gap-4 border-b border-[#EDF2EE] px-4 py-4 last:border-b-0 sm:px-6">
          {withAvatar ? <Skeleton className="h-10 w-10 shrink-0 rounded-full" /> : null}
          <div className="min-w-0 flex-1">
            <Skeleton className="h-4 w-48" />
            <Skeleton className="mt-2 h-3 w-32" />
          </div>
          <Skeleton className="h-9 w-24 shrink-0" />
        </div>
      ))}
    </div>
  );
}

/** A form: paired fields and a submit row. */
export function SkeletonForm({ fields = 6 }: { fields?: number }) {
  return (
    <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-6 sm:px-6">
      <div className="grid gap-5 sm:grid-cols-2">
        {Array.from({ length: fields }, (_, index) => (
          <div key={index}>
            <Skeleton className="h-3 w-24" />
            <Skeleton className="mt-2 h-11 w-full" />
          </div>
        ))}
      </div>
      <div className="mt-8 flex gap-3 border-t border-[#DCE8E0] pt-6">
        <Skeleton className="h-11 w-32" />
        <Skeleton className="h-11 w-24" />
      </div>
    </div>
  );
}

/** A chart panel: the heading, the range buttons, and the plot area. */
export function SkeletonChart() {
  return (
    <div className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Skeleton className="h-5 w-40" />
        <div className="flex gap-2">
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-8 w-16" />
          ))}
        </div>
      </div>
      <Skeleton className="mt-6 h-56 w-full" />
    </div>
  );
}

/**
 * The announcement that goes with any of the above.
 *
 * Skeletons are `aria-hidden`, so without this a screen reader hears nothing at all while
 * a page loads. One live region says it once, rather than every box announcing itself.
 */
export function SkeletonAnnounce({ label = 'Loading' }: { label?: string }) {
  return (
    <p role="status" aria-live="polite" className="sr-only">
      {label}
    </p>
  );
}
