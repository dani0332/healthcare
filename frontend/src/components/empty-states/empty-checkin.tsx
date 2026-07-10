export function EmptyCheckin() {
  return (
    <div className="rounded-xl border border-[#3B6B4E]/25 bg-white px-5 py-10 text-center shadow-sm">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#EBF4EE]" aria-hidden>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#3B6B4E" strokeWidth="1.75">
          <path d="M12 21.593c-5.63-5.539-11-10.297-11-14.402 0-3.791 3.068-5.191 5.281-5.191 1.312 0 4.151.501 5.719 4.457 1.59-3.968 4.464-4.447 5.726-4.447 2.54 0 5.274 1.621 5.274 5.181 0 4.069-5.136 8.625-11 14.402z" strokeLinejoin="round" />
        </svg>
      </div>
      <p className="font-display text-base font-medium text-[#1a2e22]">No check-ins this week</p>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#5c6d5f]">
        Use the form above to log today&apos;s mood and wellbeing. Daily check-ins reveal patterns over time.
      </p>
    </div>
  );
}
