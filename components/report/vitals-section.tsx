import { BP_COLORS, BS_COLORS, classifyBloodPressure, classifyBloodSugarMgDl, bloodSugarMgDl } from "@/lib/health/vitals-classify";
import type { VitalRow } from "@/lib/health/vitals-stats";
import {
  bpAverages,
  bpHighLow,
  bpTrendInWindow,
  bsFastingPostStats,
  bsTargetPercentInRange,
} from "@/lib/health/report-metrics";

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return { date: iso, time: "" };
  return {
    date: d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
    time: d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" }),
  };
}

function who(v: VitalRow) {
  return v.logged_by_name?.trim() || "Caregiver";
}

type Props = {
  bpRows: VitalRow[];
  bsRows: VitalRow[];
  dateRangeLabel: string;
};

export function VitalsSection({ bpRows, bsRows, dateRangeLabel }: Props) {
  const bpLast10 = bpRows.slice(0, 10);
  const bsLast10 = bsRows.slice(0, 10);
  const bpAvg = bpAverages(bpRows);
  const bpHL = bpHighLow(bpRows);
  const trend = bpTrendInWindow(bpRows);
  const bsStats = bsFastingPostStats(bsRows);
  const targetPct = bsTargetPercentInRange(bsRows);

  return (
    <>
      {bpRows.length > 0 ? (
        <section className="report-section-card report-break-before rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
          <h2 className="font-display border-b border-[#E8E0D8] pb-3 text-[20px] font-medium text-[#1A2E22] print:border-black">
            Blood pressure log
          </h2>
          <p className="mt-2 text-xs text-[#8A9A8D] print:text-black">{dateRangeLabel}</p>

          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3 text-sm print:border-black">
              <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">Average</p>
              <p className="mt-1 font-display text-lg text-[#1A2E22] print:text-black">
                {bpAvg ? `${Math.round(bpAvg.avgSys)}/${Math.round(bpAvg.avgDia)} mmHg` : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3 text-sm print:border-black">
              <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">Highest</p>
              <p className="mt-1 font-medium text-[#1A2E22] print:text-black">
                {bpHL
                  ? `${bpHL.highest.systolic}/${bpHL.highest.diastolic} (${formatWhen(bpHL.highest.measured_at).date})`
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3 text-sm print:border-black">
              <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">Lowest</p>
              <p className="mt-1 font-medium text-[#1A2E22] print:text-black">
                {bpHL
                  ? `${bpHL.lowest.systolic}/${bpHL.lowest.diastolic} (${formatWhen(bpHL.lowest.measured_at).date})`
                  : "—"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3 text-sm print:border-black">
              <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">Trend</p>
              <p className="mt-1 font-medium text-[#1A2E22] print:text-black">{trend}</p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="report-table w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#EBF4EE] print:bg-white">
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Date</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Time</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Systolic</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Diastolic</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Heart rate</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Classification</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Logged by</th>
                </tr>
              </thead>
              <tbody>
                {bpLast10.map((r, i) => {
                  const s = r.systolic ?? 0;
                  const dia = r.diastolic ?? 0;
                  const { bucket, label } = classifyBloodPressure(s, dia);
                  const w = formatWhen(r.measured_at);
                  const color = BP_COLORS[bucket];
                  return (
                    <tr key={r.id} className={i % 2 === 1 ? "bg-[#FAFAF9] print:bg-white" : ""}>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{w.date}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{w.time}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{r.systolic ?? "—"}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{r.diastolic ?? "—"}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{r.heart_rate ?? "—"}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">
                        <span
                          className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold text-white print:border print:border-black print:text-black print:[background:none]"
                          style={{ backgroundColor: color }}
                        >
                          {label}
                        </span>
                      </td>
                      <td className="border border-[#E8E0D8] px-2 py-2 text-[#5C6D5F] print:border-black">{who(r)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}

      {bsRows.length > 0 ? (
        <section className="report-section-card report-break-before rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
          <h2 className="font-display border-b border-[#E8E0D8] pb-3 text-[20px] font-medium text-[#1A2E22] print:border-black">
            Blood sugar log
          </h2>

          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3 text-sm print:border-black">
              <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">Avg fasting</p>
              <p className="mt-1 font-display text-lg text-[#1A2E22] print:text-black">
                {bsStats.avgFastingMg != null ? `${Math.round(bsStats.avgFastingMg)} mg/dL` : "—"}
                {bsStats.fastingCount === 0 ? <span className="ml-1 text-xs text-[#8A9A8D]">(no fasting-tagged)</span> : null}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3 text-sm print:border-black">
              <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">Avg post-meal</p>
              <p className="mt-1 font-display text-lg text-[#1A2E22] print:text-black">
                {bsStats.avgPostMealMg != null ? `${Math.round(bsStats.avgPostMealMg)} mg/dL` : "—"}
                {bsStats.postCount === 0 ? <span className="ml-1 text-xs text-[#8A9A8D]">(no post-meal tagged)</span> : null}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#FAFAF9] p-3 text-sm print:border-black">
              <p className="text-xs font-semibold uppercase text-[#8A9A8D] print:text-black">In target range</p>
              <p className="mt-1 font-display text-lg text-[#1A2E22] print:text-black">{targetPct != null ? `${targetPct}%` : "—"}</p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="report-table w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="bg-[#EBF4EE] print:bg-white">
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Date</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Time</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Value</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Unit</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Context</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Classification</th>
                  <th className="border border-[#E8E0D8] px-2 py-2 text-xs font-bold print:border-black">Logged by</th>
                </tr>
              </thead>
              <tbody>
                {bsLast10.map((r, i) => {
                  const u = (r.blood_sugar_unit as "mg/dL" | "mmol/L") || "mg/dL";
                  const mg = bloodSugarMgDl(r.blood_sugar_value ?? 0, u === "mmol/L" ? "mmol/L" : "mg/dL");
                  const { bucket, label } = classifyBloodSugarMgDl(mg, r.blood_sugar_context ?? "Random");
                  const w = formatWhen(r.measured_at);
                  const color = BS_COLORS[bucket];
                  return (
                    <tr key={r.id} className={i % 2 === 1 ? "bg-[#FAFAF9] print:bg-white" : ""}>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{w.date}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{w.time}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{r.blood_sugar_value ?? "—"}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{u}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">{r.blood_sugar_context ?? "—"}</td>
                      <td className="border border-[#E8E0D8] px-2 py-2 print:border-black">
                        <span
                          className="inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold text-white print:border print:border-black print:text-black print:[background:none]"
                          style={{ backgroundColor: color }}
                        >
                          {label}
                        </span>
                      </td>
                      <td className="border border-[#E8E0D8] px-2 py-2 text-[#5C6D5F] print:border-black">{who(r)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : null}
    </>
  );
}
