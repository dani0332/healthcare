"use client";

type Props = {
  tab: "bp" | "bs";
  onLogClick: () => void;
  emptyMessage?: string;
  isSelf?: boolean;
  firstName?: string;
};

export function EmptyVitals({
  tab,
  onLogClick,
  emptyMessage,
  isSelf = true,
  firstName = "your loved one",
}: Props) {
  const isBp = tab === "bp";
  const ranges = isBp
    ? [
        { label: "Normal", value: "< 120/80", color: "#7BAE8A", bg: "#EBF4EE", text: "#2d5c3d" },
        { label: "Elevated", value: "120–129/< 80", color: "#F2A97E", bg: "#FDF0E8", text: "#8b4a24" },
        { label: "High", value: "≥ 130/80", color: "#c45c4a", bg: "#fdf4f2", text: "#7a3d32" },
      ]
    : [
        { label: "Normal", value: "70–99 mg/dL", color: "#7BAE8A", bg: "#EBF4EE", text: "#2d5c3d" },
        { label: "Pre-meal", value: "< 130 mg/dL", color: "#F2A97E", bg: "#FDF0E8", text: "#8b4a24" },
        { label: "High", value: "> 180 mg/dL", color: "#c45c4a", bg: "#fdf4f2", text: "#7a3d32" },
      ];
  return (
    <div className="rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
      <div className="px-8 py-10 text-center">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF4EE]" aria-hidden>
          {isBp ? (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7BAE8A" strokeWidth="1.75"><path d="M3 12h4l2-7 4 14 2-7h6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          ) : (
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#7BAE8A" strokeWidth="1.75"><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
        </div>
        <h3 className="font-display text-xl font-medium tracking-[-0.02em] text-[#1A2E22]">
          No vitals recorded yet
        </h3>
        <p className="mx-auto mt-2 max-w-sm text-[15px] leading-relaxed text-[#5C6D5F]">
          {emptyMessage ??
            (isSelf
              ? "Start tracking your blood pressure and blood sugar to spot trends over time."
              : `Log ${firstName}'s vitals to build a health picture your doctor will thank you for.`)}
        </p>
        <button
          type="button"
          onClick={onLogClick}
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#F2A97E] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:opacity-95"
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden><path d="M12 5v14M5 12h14" strokeLinecap="round" /></svg>
          Log first reading
        </button>
      </div>
      <div className="border-t border-[#E8E0D8] px-6 py-5">
        <p className="mb-3 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8A9A8D]">Reference ranges</p>
        <div className="flex flex-wrap gap-2">
          {ranges.map((r) => (
            <div key={r.label} className="flex items-center gap-2 rounded-xl border px-3 py-2" style={{ borderColor: `${r.color}55`, backgroundColor: r.bg }}>
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: r.color }} aria-hidden />
              <span className="text-xs font-semibold" style={{ color: r.text }}>{r.label}</span>
              <span className="text-xs" style={{ color: r.text, opacity: 0.75 }}>{r.value}</span>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[11px] text-[#8A9A8D]">For reference only. Always consult your doctor.</p>
      </div>
    </div>
  );
}
