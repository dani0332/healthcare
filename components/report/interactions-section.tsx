import type { InteractionWarning } from "@/lib/fda-interactions";

function severityLabel(s: InteractionWarning["severity"]) {
  if (s === "severe") return "Severe";
  if (s === "moderate") return "Moderate";
  return "Mild";
}

type Props = {
  interactions: InteractionWarning[];
};

const DISCLAIMER =
  "Drug interaction information is sourced from the FDA drug label database and is provided for informational purposes only. This is not medical advice. Always consult your pharmacist or doctor before making any changes to medications.";

export function ReportInteractionsSection({ interactions }: Props) {
  if (interactions.length === 0) return null;

  return (
    <section className="report-section-card report-break-before rounded-2xl border border-[#E8B86D]/50 bg-[#FDF9F0] p-6 shadow-sm print:border-black print:bg-white">
      <h2 className="font-display border-b border-[#E8D4A8] pb-3 text-[20px] font-medium text-[#1A2E22] print:border-black">
        Drug Interaction Alerts
      </h2>
      <ul className="mt-4 space-y-4">
        {interactions.map((w) => (
          <li
            key={`${w.medication1Id}-${w.medication2Id}`}
            className="rounded-xl border border-[#E8D4A8] bg-white p-4 print:border-black print:bg-white"
          >
            <p className="font-semibold text-[#1A2E22] print:text-black">
              {w.medication1} + {w.medication2}{" "}
              <span className="text-sm font-normal text-[#8b4a24] print:text-black">({severityLabel(w.severity)})</span>
            </p>
            <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F] print:text-black">
              {w.description.length > 600 ? `${w.description.slice(0, 600).trim()}…` : w.description}
            </p>
            <p className="mt-1 text-[10px] text-[#8A9A8D] print:text-black">Source: {w.source}</p>
          </li>
        ))}
      </ul>
      <p className="mt-6 border-t border-[#E8D4A8] pt-4 text-xs leading-relaxed text-[#5C6D5F] print:border-black print:text-black">
        {DISCLAIMER}
      </p>
    </section>
  );
}
