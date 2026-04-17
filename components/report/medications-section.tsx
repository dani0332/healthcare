import { parseLocalDate, startOfDay } from "@/lib/parse-local-date";

export type MedRow = {
  id: string;
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor: string | null;
  refill_date: string | null;
};

type AdherencePerMed = {
  id: string;
  label: string;
  takenDays: number;
  expectedDays: number;
  pct: number;
};

type Props = {
  medications: MedRow[];
  overallPct: number | null;
  scheduledTotal: number;
  takenTotal: number;
  perMed: AdherencePerMed[];
  now: Date;
};

function refillTone(refillDate: string | null, now: Date): "overdue" | "soon" | "ok" | "none" {
  if (!refillDate?.trim()) return "none";
  const d = parseLocalDate(refillDate.trim());
  if (Number.isNaN(d.getTime())) return "none";
  const today = startOfDay(now);
  if (d < today) return "overdue";
  const diff = Math.floor((d.getTime() - today.getTime()) / 86400000);
  if (diff <= 7) return "soon";
  return "ok";
}

function refillCellClass(tone: ReturnType<typeof refillTone>) {
  if (tone === "overdue") return "text-[#9b4336] font-semibold";
  if (tone === "soon") return "text-[#b85a2c] font-semibold";
  if (tone === "ok") return "text-[#2d5c3d]";
  return "text-[#5C6D5F]";
}

export function MedicationsSection({ medications, overallPct, scheduledTotal, takenTotal, perMed, now }: Props) {
  return (
    <section className="report-section-card report-break-before rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
      <h2 className="font-display border-b border-[#E8E0D8] pb-3 text-[20px] font-medium text-[#1A2E22] print:border-black">
        Current medications
      </h2>

      {medications.length === 0 ? (
        <p className="mt-4 text-sm text-[#8A9A8D] print:text-black">No active medications recorded.</p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="report-table w-full min-w-[640px] border-collapse text-left text-sm">
            <thead>
              <tr className="bg-[#EBF4EE] print:bg-white">
                <th className="border border-[#E8E0D8] px-3 py-2 font-bold text-[#1A2E22] print:border-black">Medication</th>
                <th className="border border-[#E8E0D8] px-3 py-2 font-bold text-[#1A2E22] print:border-black">Dosage</th>
                <th className="border border-[#E8E0D8] px-3 py-2 font-bold text-[#1A2E22] print:border-black">Frequency</th>
                <th className="border border-[#E8E0D8] px-3 py-2 font-bold text-[#1A2E22] print:border-black">Prescribing doctor</th>
                <th className="border border-[#E8E0D8] px-3 py-2 font-bold text-[#1A2E22] print:border-black">Refill date</th>
              </tr>
            </thead>
            <tbody>
              {medications.map((m, i) => {
                const tone = refillTone(m.refill_date, now);
                const refillLabel = m.refill_date
                  ? parseLocalDate(m.refill_date).toLocaleDateString(undefined, {
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })
                  : "—";
                return (
                  <tr key={m.id} className={i % 2 === 1 ? "bg-[#FAFAF9] print:bg-white" : "bg-white"}>
                    <td className="border border-[#E8E0D8] px-3 py-2 font-medium text-[#1A2E22] print:border-black">{m.name}</td>
                    <td className="border border-[#E8E0D8] px-3 py-2 text-[#5C6D5F] print:border-black">{m.dosage ?? "—"}</td>
                    <td className="border border-[#E8E0D8] px-3 py-2 text-[#5C6D5F] print:border-black">{m.frequency ?? "—"}</td>
                    <td className="border border-[#E8E0D8] px-3 py-2 text-[#5C6D5F] print:border-black">{m.prescribing_doctor?.trim() || "—"}</td>
                    <td className={`border border-[#E8E0D8] px-3 py-2 print:border-black ${refillCellClass(tone)}`}>{refillLabel}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="mt-6 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4 print:border-black print:bg-white">
        <p className="text-sm font-semibold text-[#1A2E22] print:text-black">Adherence summary (last 30 days)</p>
        {overallPct != null && scheduledTotal > 0 ? (
          <p className="mt-2 text-sm text-[#5C6D5F] print:text-black">
            Medication adherence last 30 days: <span className="font-semibold text-[#2d5c3d] print:text-black">{overallPct}%</span>{" "}
            ({takenTotal} of {scheduledTotal} expected doses logged as taken)
          </p>
        ) : (
          <p className="mt-2 text-sm text-[#8A9A8D] print:text-black">Not enough data to calculate adherence.</p>
        )}
        {perMed.length > 0 ? (
          <ul className="mt-3 space-y-1 text-sm text-[#5C6D5F] print:text-black">
            {perMed.map((p) => (
              <li key={p.id}>
                <span className="font-medium text-[#1A2E22] print:text-black">{p.label}:</span> {p.takenDays}/{p.expectedDays} days (
                {p.pct}%)
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
