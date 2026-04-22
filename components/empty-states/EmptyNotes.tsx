export function EmptyNotes() {
  return (
    <div className="mt-4 rounded-xl border border-[#7BAE8A]/25 bg-white px-5 py-10 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF4EE]" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7BAE8A" strokeWidth="1.75">
          <path d="M6 4h9l3 3v13a1 1 0 01-1 1H6a1 1 0 01-1-1V5a1 1 0 011-1z" strokeLinejoin="round" />
          <path d="M9 12h6M9 16h4" strokeLinecap="round" />
          <path d="M15 4v3h3" strokeLinecap="round" />
        </svg>
      </div>
      <p className="font-display text-base font-medium text-[#1a2e22]">No notes yet</p>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#5c6d5f]">
        Post an update above to keep the care circle informed. Notes refresh automatically every 30 seconds.
      </p>
    </div>
  );
}
