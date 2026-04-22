import Link from "next/link";

export function EmptySidebarProfile() {
  return (
    <div className="mx-3 mb-2 rounded-xl border border-[#7BAE8A]/25 bg-[#7BAE8A]/10 p-3">
      <p className="text-xs font-semibold leading-snug text-[#7BAE8A]">No profile yet</p>
      <p className="mt-1 text-[11px] leading-snug text-white/50">
        Create a care profile to unlock all features.
      </p>
      <Link
        href="/profile/new"
        className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#7BAE8A] py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden>
          <path d="M12 5v14M5 12h14" strokeLinecap="round" />
        </svg>
        Create profile
      </Link>
    </div>
  );
}
