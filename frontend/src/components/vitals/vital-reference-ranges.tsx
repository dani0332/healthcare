'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { getVitalDotClass, getVitalTypeLabel, vitalReferenceRanges } from '@/lib/vitals';
import type { VitalReferenceRange } from '@/lib/vitals';
import type { VitalType } from '@/types/vitals';

type Props = {
  type: VitalType;
};

/**
 * The reference guide shown beside a vital's readings.
 *
 * Each range is a button rather than a label: the numbers are the thing people want to carry
 * into a conversation with a clinician, and on a phone the chips are too small to select by
 * dragging. Tapping one opens it large enough to read aloud and offers a copy.
 */
export function VitalReferenceRanges({ type }: Props) {
  const ranges = vitalReferenceRanges[type];
  const [selected, setSelected] = useState<VitalReferenceRange | null>(null);

  if (!ranges?.length) {
    return null;
  }

  return (
    <section className="rounded-[1.35rem] border border-[#DDE7E1] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8A9A8D]">Reference ranges</p>
      <h2 className="mt-1 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
        {getVitalTypeLabel(type)} guide
      </h2>
      <div className="mt-4 flex flex-wrap gap-2">
        {ranges.map((range) => (
          <button
            key={`${range.label}-${range.range}`}
            type="button"
            onClick={() => setSelected(range)}
            aria-haspopup="dialog"
            className="inline-flex min-h-9 items-center gap-2 rounded-full border border-[#DDE7E1] bg-[#FDFBF8] px-3 py-2 text-xs font-semibold text-[#5C6D5F] transition hover:border-[#108135] hover:bg-[#F1F8F3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#108135]/25"
          >
            <span className={`h-2.5 w-2.5 rounded-full ${getVitalDotClass(range.tone)}`} aria-hidden />
            <span className="text-[#1A2E22]">{range.label}</span>
            <span>{range.range}</span>
          </button>
        ))}
      </div>
      <p className="mt-4 text-xs leading-5 text-[#8A9A8D]">For reference only. Always consult your doctor.</p>

      {selected ? (
        <ReferenceDialog type={type} range={selected} onClose={() => setSelected(null)} />
      ) : null}
    </section>
  );
}

function ReferenceDialog({ type, range, onClose }: { type: VitalType; range: VitalReferenceRange; onClose: () => void }) {
  // Escape closes it. Expected of any dialog, and the only way out for someone navigating by
  // keyboard who has not reached the buttons yet.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copyText = `${getVitalTypeLabel(type)} — ${range.label}: ${range.range}`;

  const copy = async () => {
    try {
      // Not available on an insecure origin or when the page lacks focus, so the failure is
      // reported rather than silently doing nothing.
      await navigator.clipboard.writeText(copyText);
      toast.success('Copied.');
    } catch {
      toast.error('Could not copy. Select the text instead.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/40 px-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vital-reference-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-[#DDE7E1] bg-white p-6 shadow-xl"
        onClick={(event) => event.stopPropagation()}
      >
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8A9A8D]">{getVitalTypeLabel(type)}</p>

        <div className="mt-2 flex items-center gap-2.5">
          <span className={`h-3 w-3 rounded-full ${getVitalDotClass(range.tone)}`} aria-hidden />
          <h3 id="vital-reference-title" className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
            {range.label}
          </h3>
        </div>

        {/* Large and selectable: this is the number being read out or written down. */}
        <p className="mt-4 select-all rounded-xl border border-[#DDE7E1] bg-[#FDFBF8] px-4 py-4 text-center text-2xl font-semibold tracking-tight text-[#1A2E22]">
          {range.range}
        </p>

        <p className="mt-4 text-xs leading-5 text-[#8A9A8D]">For reference only. Always consult your doctor.</p>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => void copy()}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-[#108135] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0D6D2D]"
          >
            Copy
          </button>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-[#E6EDEB] bg-white px-4 py-2 text-sm font-medium text-[#315C42] transition-colors hover:bg-[#F6FAF7]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
