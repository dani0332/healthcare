import Link from "next/link";

export function FirstUseBanner({ firstName }: { firstName: string }) {
  return (
    <div className="mb-[14px] overflow-hidden rounded-2xl border border-[#7BAE8A]/30 bg-[#EBF4EE] px-6 py-5">
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#4A7A5C]">
        Getting started
      </p>
      <h2 className="font-display mt-1 text-lg font-medium text-[#1A2E22]">
        Welcome, {firstName}. Your dashboard is ready.
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">
        Add a medication or upcoming appointment to see your care summary come to life.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <Link
          href="/medications"
          className="inline-flex items-center gap-2 rounded-xl bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#6a9d79]"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
          Add a medication
        </Link>
        <Link
          href="/appointments"
          className="inline-flex items-center gap-2 rounded-xl border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#4A7A5C] transition-colors hover:bg-white/80"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
            <rect x="4" y="5" width="16" height="15" rx="2" />
            <path d="M8 3v4M16 3v4M4 11h16" strokeLinecap="round" />
          </svg>
          Add an appointment
        </Link>
      </div>
    </div>
  );
}
