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
        className="inline-flex items-center justify-center rounded-2xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
      >
        Print Report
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
