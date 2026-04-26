import Link from "next/link";

type Props = {
  profileId: string;
  emptyMessage?: string;
  isSelf?: boolean;
  firstName?: string;
};

export function EmptyMedications({ profileId, emptyMessage, isSelf = true, firstName = "your loved one" }: Props) {
  const encoded = encodeURIComponent(profileId);
  return (
    <div className="mt-10 rounded-2xl border border-[#E8E0D8] bg-white px-6 py-12 text-center shadow-sm">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF4EE]" aria-hidden>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7BAE8A" strokeWidth="1.75">
          <rect x="6" y="8" width="12" height="8" rx="2" />
          <path d="M9 8V6a3 3 0 016 0v2" strokeLinecap="round" />
          <path d="M12 11v3M10.5 12.5h3" strokeLinecap="round" />
        </svg>
      </div>
      <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">
        No medications tracked yet
      </h3>
      <p className="mx-auto mt-2 max-w-xs text-[15px] leading-relaxed text-[#5C6D5F]">
        {emptyMessage ??
          (isSelf
            ? "Adding medications takes 30 seconds — and you'll never miss a dose again."
            : `Add ${firstName}'s medications to get refill reminders and interaction alerts.`)}
      </p>
      <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
        <Link
          href={`/medications/new?profileId=${encoded}`}
          className="inline-flex items-center justify-center gap-2 rounded-2xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#6a9e7a]"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
          Add first medication
        </Link>
        <Link
          href={`/medications/import?profileId=${encoded}`}
          className="inline-flex items-center justify-center gap-2 rounded-2xl border border-[#7BAE8A] bg-white px-5 py-2.5 text-sm font-semibold text-[#45785A] shadow-sm transition-all duration-200 hover:bg-[#EBF4EE]"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d="M12 16V4M7 9l5-5 5 5M4 16v4h16v-4" strokeLinecap="round" strokeLinejoin="round" /></svg>
          Import from CSV
        </Link>
      </div>
    </div>
  );
}
