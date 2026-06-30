import { getVitalDotClass, getVitalTypeLabel, vitalReferenceRanges } from '@/lib/vitals';
import type { VitalType } from '@/types/vitals';

type Props = {
  type: VitalType;
};

export function VitalReferenceRanges({ type }: Props) {
  const ranges = vitalReferenceRanges[type];
  if (!ranges?.length) {
    return null;
  }

  return (
    <section className="rounded-[1.35rem] border border-[#efe7de] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8A9A8D]">Reference ranges</p>
      <h2 className="mt-1 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
        {getVitalTypeLabel(type)} guide
      </h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {ranges.map((range) => (
          <span
            key={`${range.label}-${range.range}`}
            className="inline-flex items-center gap-2 rounded-full border border-[#E8E0D8] bg-[#FDFBF8] px-3 py-2 text-xs font-semibold text-[#5C6D5F]"
          >
            <span className={`h-2.5 w-2.5 rounded-full ${getVitalDotClass(range.tone)}`} aria-hidden />
            <span className="text-[#1A2E22]">{range.label}</span>
            <span>{range.range}</span>
          </span>
        ))}
      </div>
      <p className="mt-4 text-xs leading-5 text-[#8A9A8D]">For reference only. Always consult your doctor.</p>
    </section>
  );
}
