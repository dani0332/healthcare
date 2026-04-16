"use client";

export function PrintReportButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="rounded-2xl bg-[#1A2E22] px-6 py-3 text-sm font-semibold text-white shadow-sm print:hidden hover:opacity-95"
    >
      Print report
    </button>
  );
}
