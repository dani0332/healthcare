'use client';

import {
  formatVitalDateTime,
  getVitalDisplayClassification,
  getVitalDotClass,
  getVitalToneClass,
  getVitalTypeLabel,
  isExpectedVitalReading,
  stripExpectedVitalNote,
} from '@/lib/vitals';
import type { Vital, VitalType } from '@/types/vitals';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';

type Props = {
  type: VitalType;
  vitals: Vital[];
  onEdit: (vital: Vital) => void;
  onDelete: (vitalId: string) => void;
  isDeleting?: boolean;
};

function formatContext(value: Vital['bloodSugarContext']) {
  if (value === 'fasting') return 'Fasting';
  if (value === 'post_meal') return 'After meal';
  if (value === 'random') return 'Random';
  return '-';
}

export function VitalsReadingsTable({ type, vitals, onEdit, onDelete, isDeleting = false }: Props) {
  const rows = [...vitals].sort((first, second) => new Date(second.measuredAt).getTime() - new Date(first.measuredAt).getTime());

  return (
    <section className="overflow-hidden rounded-2xl border border-[#DDE7E1] bg-white shadow-sm">
      <div className="flex items-center justify-between border-b border-[#DDE7E1] px-5 py-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#3B6B4E]">Reading history</p>
          <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
            {getVitalTypeLabel(type)} readings
          </h2>
        </div>
        <span className="rounded-full bg-[#F5F8F6] px-3 py-1 text-xs font-semibold text-[#5C6D5F]">
          Newest first
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead className="bg-[#F5F8F6] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
            <tr>
              <th className="px-5 py-3">Date and time</th>
              <th className="px-4 py-3">Reading</th>
              <th className="px-4 py-3">Context</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Logged by</th>
              <th className="px-4 py-3">Notes</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#DDE7E1]">
            {rows.map((vital) => {
              const classification = getVitalDisplayClassification(vital);
              const note = stripExpectedVitalNote(vital.notes);
              const expected = isExpectedVitalReading(vital.notes);
              return (
              <tr key={vital.id} className="align-top cursor-default transition-colors hover:bg-[#FDF8F4]">
                <td className="whitespace-nowrap px-5 py-4 font-medium text-[#1A2E22]">{formatVitalDateTime(vital.measuredAt)}</td>
                <td className="whitespace-nowrap px-4 py-4 font-semibold text-[#1A2E22]">
                  {vital.displayValue}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-[#5C6D5F]">
                  {type === 'blood_pressure' ? (vital.heartRate != null ? `${vital.heartRate} BPM` : '-') : type === 'blood_sugar' ? formatContext(vital.bloodSugarContext) : '-'}
                </td>
                <td className="px-4 py-4">
                  {classification ? (
                    <span className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold ${getVitalToneClass(classification.tone)}`}>
                      <span className={`h-2 w-2 rounded-full ${getVitalDotClass(classification.tone)}`} aria-hidden />
                      {classification.label}
                    </span>
                  ) : <span className="text-[#8A9A8D]">-</span>}
                </td>
                <td className="whitespace-nowrap px-4 py-4 text-[#5C6D5F]">{vital.loggedByName ?? 'Caregiver'}</td>
                <td className="max-w-[260px] px-4 py-4 leading-6 text-[#5C6D5F]">
                  {expected ? (
                    <>
                      <p className="font-medium text-[#315C42]">✓ Marked as within expected range</p>
                      {note ? <p className="mt-1">{note}</p> : null}
                    </>
                  ) : note || '-'}
                </td>
                <td className="px-5 py-4"><TableActionsMenu label={`Actions for ${formatVitalDateTime(vital.measuredAt)}`} items={[{ label: 'Edit', onSelect: () => onEdit(vital) }, { label: 'Delete', onSelect: () => onDelete(vital.id), disabled: isDeleting, destructive: true }]} /></td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
