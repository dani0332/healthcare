export type SymptomRow = {
  id: string;
  symptom: string;
  severity: number;
  duration: string | null;
  notes: string | null;
  occurred_at: string;
};

function severityClass(n: number) {
  if (n <= 3) return "text-[#2d5c3d] bg-[#EBF4EE] border-[#7BAE8A]/40";
  if (n <= 6) return "text-[#8b4a24] bg-[#FDF0E8] border-[#E8B86D]/50";
  return "text-[#9b4336] bg-[#fdf4f2] border-[#c45c4a]/40";
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

type Props = {
  symptoms: SymptomRow[];
};

export function SymptomsSection({ symptoms }: Props) {
  if (symptoms.length === 0) return null;

  return (
    <section className="report-section-card report-break-before rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm print:rounded-none print:shadow-none">
      <h2 className="font-display border-b border-[#E8E0D8] pb-3 text-[20px] font-medium text-[#1A2E22] print:border-black">
        Symptom journal
      </h2>
      <p className="mt-2 text-sm text-[#5C6D5F] print:text-black">
        {symptoms.length} symptom{symptoms.length === 1 ? "" : "s"} logged in the last 30 days
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="report-table w-full min-w-[640px] border-collapse text-left text-sm">
          <thead>
            <tr className="bg-[#EBF4EE] print:bg-white">
              <th className="border border-[#E8E0D8] px-3 py-2 font-bold print:border-black">Date</th>
              <th className="border border-[#E8E0D8] px-3 py-2 font-bold print:border-black">Symptom</th>
              <th className="border border-[#E8E0D8] px-3 py-2 font-bold print:border-black">Severity (1–10)</th>
              <th className="border border-[#E8E0D8] px-3 py-2 font-bold print:border-black">Duration</th>
              <th className="border border-[#E8E0D8] px-3 py-2 font-bold print:border-black">Notes</th>
            </tr>
          </thead>
          <tbody>
            {symptoms.map((s, i) => (
              <tr key={s.id} className={i % 2 === 1 ? "bg-[#FAFAF9] print:bg-white" : ""}>
                <td className="border border-[#E8E0D8] px-3 py-2 text-[#5C6D5F] print:border-black">{formatWhen(s.occurred_at)}</td>
                <td className="border border-[#E8E0D8] px-3 py-2 font-medium text-[#1A2E22] print:border-black">{s.symptom}</td>
                <td className="border border-[#E8E0D8] px-3 py-2 print:border-black">
                  <span
                    className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold print:border-black print:bg-white ${severityClass(s.severity)}`}
                  >
                    {s.severity}
                  </span>
                </td>
                <td className="border border-[#E8E0D8] px-3 py-2 text-[#5C6D5F] print:border-black">{s.duration?.trim() || "—"}</td>
                <td className="max-w-[240px] border border-[#E8E0D8] px-3 py-2 text-[#5C6D5F] print:border-black">{s.notes?.trim() || "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
