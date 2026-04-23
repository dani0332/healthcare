"use client";

import Link from "next/link";

type Props = {
  profileId: string;
};

export function ReportActions({ profileId }: Props) {
  return (
    <div className="flex flex-wrap gap-3 print:hidden">
      <button
        type="button"
        onClick={() => window.print()}
        className="inline-flex items-center gap-2 rounded-2xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:-translate-y-px hover:opacity-95"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
          <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        Download PDF
      </button>
      <Link
        href={`/profile/${encodeURIComponent(profileId)}`}
        className="inline-flex items-center justify-center rounded-2xl border-2 border-[#7BAE8A] bg-white px-6 py-3 text-sm font-semibold text-[#45785A] transition-colors hover:bg-[#EBF4EE]"
      >
        Back to Profile
      </Link>
    </div>
  );
}
