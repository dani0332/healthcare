export function EmptySymptoms() {
  return (
    <div className="mt-4 rounded-xl border border-[#7BAE8A]/25 bg-white px-5 py-10 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF4EE]" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#7BAE8A" strokeWidth="1.75">
          <path d="M12 20h9" strokeLinecap="round" />
          <path d="M16.5 3.5a2.121 2.121 0 013 3L7 19l-4 1 1-4L16.5 3.5z" strokeLinejoin="round" />
        </svg>
      </div>
      <p className="font-display text-base font-medium text-[#1a2e22]">Quiet days are okay too</p>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#5c6d5f]">
        When something comes up — even small changes — jot it here. Patterns help doctors help your loved one.
      </p>
    </div>
  );
}
