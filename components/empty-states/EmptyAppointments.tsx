import Link from "next/link";

type Props = { profileId: string; emptyMessage?: string; isSelf?: boolean; firstName?: string };

export function EmptyAppointments({ profileId, emptyMessage, isSelf = true, firstName = "your loved one" }: Props) {
  const encoded = encodeURIComponent(profileId);
  return (
    <div className="rounded-xl border border-[#7BAE8A]/25 bg-white px-6 py-10 text-center shadow-sm">
      <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF4EE]" aria-hidden>
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7BAE8A" strokeWidth="1.75">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 11h16" strokeLinecap="round" />
          <path d="M8 15h2M12 15h4" strokeLinecap="round" />
        </svg>
      </div>
      <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-[#1a2e22]">
        No upcoming appointments
      </h3>
      <p className="mx-auto mt-2 max-w-xs text-sm leading-relaxed text-[#5c6d5f]">
        {emptyMessage ??
          (isSelf
            ? "Add your next appointment and your care circle will always know where you need to be."
            : `Track ${firstName}'s appointments so the whole circle stays in the loop.`)}
      </p>
      <Link
        href={`/appointments/new?profileId=${encoded}`}
        className="mt-6 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#6a9e7a]"
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
        Schedule first appointment
      </Link>
    </div>
  );
}
