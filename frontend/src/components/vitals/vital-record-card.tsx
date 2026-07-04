'use client';

import {
  formatVitalDateTime,
  getVitalDisplayClassification,
  getVitalToneClass,
  getVitalTypeLabel,
  isExpectedVitalReading,
  stripExpectedVitalNote,
} from '@/lib/vitals';
import type { Vital } from '@/types/vitals';

type Props = {
  vital: Vital;
  onEdit: (vital: Vital) => void;
  onDelete: (vitalId: string) => void;
  isDeleting?: boolean;
};

export function VitalRecordCard({ vital, onEdit, onDelete, isDeleting = false }: Props) {
  const classification = getVitalDisplayClassification(vital);
  const expected = isExpectedVitalReading(vital.notes);
  const note = stripExpectedVitalNote(vital.notes);

  return (
    <article className="rounded-[1.35rem] border border-[#efe7de] bg-white p-5 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">{getVitalTypeLabel(vital.vitalType)}</p>
          <h3 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl leading-tight text-[#1a2e22]">
            {vital.displayValue}
          </h3>
          <p className="mt-2 text-sm text-[#5c6d5f]">
            {formatVitalDateTime(vital.measuredAt)}
            {vital.loggedByName ? ` · Logged by ${vital.loggedByName}` : ''}
          </p>
        </div>

        {classification ? (
          <span className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ${getVitalToneClass(classification.tone)}`}>
            {classification.label}
          </span>
        ) : null}
      </div>

      {expected || note ? (
        <div className="mt-4 rounded-2xl bg-[#fbf8f4] px-4 py-3 text-sm leading-6 text-[#5c6d5f]">
          {expected ? <p className="font-medium text-[#4A7A5C]">✓ Marked as within expected range</p> : null}
          {note ? <p className={expected ? 'mt-1' : ''}>{note}</p> : null}
        </div>
      ) : null}

      <div className="mt-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onEdit(vital)}
          className="rounded-full border border-[#e6ddd3] bg-white px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
        >
          Edit
        </button>
        <button
          type="button"
          onClick={() => onDelete(vital.id)}
          disabled={isDeleting}
          className="rounded-full border border-[#f3d9d6] bg-[#fff5f4] px-4 py-2 text-sm font-semibold text-[#a23b35] transition hover:bg-[#fdf0ee] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isDeleting ? 'Deleting…' : 'Delete'}
        </button>
      </div>
    </article>
  );
}
