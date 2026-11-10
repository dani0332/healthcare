'use client';

import Link from 'next/link';
import { formatDashboardDay } from '@/lib/dashboard-date';
import { useEffect, useMemo, useState } from 'react';
import { getVitalDisplayClassification, getVitalDotClass, getVitalToneClass, getVitalTypeLabel, stripExpectedVitalNote } from '@/lib/vitals';
import { vitalReferenceFooter, vitalReferenceGuidance } from '@/lib/vital-reference-guidance';
import type { VitalReferenceGuidance } from '@/lib/vital-reference-guidance';
import type { Vital, VitalTrendResponse, VitalType } from '@/types/vitals';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { VitalsTrendChart } from './vitals-trend-chart';

type ProfileChoice = {
  id: string;
  label: string;
};

type Props = {
  activeProfileId?: string | null;
  profiles: ProfileChoice[];
  vitals: Vital[];
  selectedType: VitalType;
  trendRange: '30' | '90' | 'all';
  onProfileChange: (profileId: string) => void;
  onTypeChange: (type: VitalType) => void;
  onTrendRangeChange: (range: '30' | '90' | 'all') => void;
  onLogVital: () => void;
  onPrint: () => void;
  onExport: () => void;
  /** Opens the full reading history below, with the retention window selected. */
  onEdit: (vital: Vital) => void;
  onDelete: (vitalId: string) => void;
  canLog: boolean;
  canEdit: boolean;
  canDelete: boolean;
  isDeleting?: boolean;
  trend?: VitalTrendResponse;
  isTrendLoading?: boolean;
};

const snapshotOptions: Array<{ type: VitalType | 'respiration'; label: string; icon: string }> = [
  { type: 'blood_pressure', label: 'Blood Pressure', icon: '/images/dashboard/BloodPressure.svg' },
  { type: 'blood_sugar', label: 'Blood Sugar', icon: '/images/dashboard/BloodSugar.svg' },
  { type: 'heart_rate', label: 'Heart Rate', icon: '/images/dashboard/HeartRate.svg' },
  { type: 'temperature', label: 'Temperature', icon: '/images/dashboard/Temperature.svg' },
  { type: 'spo2', label: 'Oxygen (SpO₂)', icon: '/images/dashboard/Oxygen.svg' },
  { type: 'weight', label: 'Weight', icon: '/images/dashboard/Weight.svg' },
];

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/**
 * When a reading was taken, said in full enough to not be mistaken for today.
 *
 * The tiles used to show a bare clock time. On a card headed "Today's Snapshot" that reads
 * as this morning, and the card shows the most recent reading of each kind however old it
 * is -- so a weight from three weeks ago appeared as "7:57 PM" with nothing to say
 * otherwise. Today keeps the bare time, because for today it is not ambiguous.
 */
function formatReadingMoment(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';

  const time = formatTime(value);
  const day = formatDashboardDay(date);
  return day === 'Today' ? time : `${day} · ${time}`;
}

function formatSnapshotValue(type: VitalType | 'respiration', vital: Vital | undefined) {
  if (!vital) return { value: '—', unit: '' };

  if (type === 'blood_pressure' && vital.systolic != null && vital.diastolic != null) {
    return { value: `${vital.systolic}/${vital.diastolic}`, unit: 'mmHg' };
  }
  if (type === 'blood_sugar' && vital.bloodSugarValue != null) {
    return { value: String(vital.bloodSugarValue), unit: vital.bloodSugarUnit ?? 'mg/dL' };
  }
  if (type === 'heart_rate' && vital.heartRate != null) {
    return { value: String(vital.heartRate), unit: 'bpm' };
  }
  if (type === 'temperature' && vital.temperatureValue != null) {
    return { value: String(vital.temperatureValue), unit: `°${vital.temperatureUnit ?? 'F'}` };
  }
  if (type === 'weight' && vital.weightValue != null) {
    return { value: String(vital.weightValue), unit: vital.weightUnit ?? 'lbs' };
  }
  if ((type === 'spo2' || type === 'oxygen') && vital.oxygenSaturation != null) {
    return { value: String(vital.oxygenSaturation), unit: '%' };
  }

  return { value: vital.displayValue || '—', unit: '' };
}

function latestForType(vitals: Vital[], type: VitalType) {
  return vitals
    .filter((vital) => (type === 'spo2' ? vital.vitalType === 'spo2' || vital.vitalType === 'oxygen' : vital.vitalType === type))
    .sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime())[0];
}

function getStatus(vital: Vital | undefined) {
  return vital ? getVitalDisplayClassification(vital)?.label ?? 'Normal' : 'Normal';
}

export function VitalsLockedLayout({
  vitals,
  selectedType,
  onTypeChange,
  onLogVital,
  onPrint,
  onExport,
  onEdit,
  onDelete,
  canLog,
  canEdit,
  canDelete,
  isDeleting = false,
  trend,
  isTrendLoading = false,
}: Props) {
  const selectedDate = new Date().toISOString().slice(0, 10);
  const [selectedReference, setSelectedReference] = useState<VitalReferenceGuidance | null>(null);

  const latestVitals = useMemo(
    () => [...vitals].sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime()),
    [vitals],
  );

  const visibleRows = latestVitals.slice(0, 5);

  return (
    <section className="space-y-6 bg-white text-[#1A2E22]">
      <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="page-title">Vitals</h1>
          <p className="mt-2 text-base text-[#7A9186] sm:text-lg">Track record vital signs to keep the care team informed</p>
        </div>
        {canLog ? (
        <button
          type="button"
          onClick={onLogVital}
          className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#108135] px-6 text-sm font-semibold text-white transition hover:bg-[#0b6b2c]"
        >
          <svg className="h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M8 3v10M3 8h10" strokeLinecap="round" />
          </svg>
          Log reading
        </button>
        ) : null}
      </header>

      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            {/* "Today's" was a claim the card could not keep: it shows the most recent
                reading of each kind, which may be days old. */}
            <h2 className="text-xl font-semibold sm:text-2xl">Latest Snapshot</h2>
            <p className="mt-1 text-sm text-[#7A9186]">The most recent reading for each vital</p>
          </div>
          <p className="text-sm font-medium text-[#1A2E22]">↻ &nbsp;Last Updated: {formatTime(latestVitals[0]?.measuredAt ?? '')}</p>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {snapshotOptions.map((option) => {
            const vital = option.type === 'respiration' ? undefined : latestForType(vitals, option.type);
            const reading = formatSnapshotValue(option.type, vital);
            return (
              <article key={option.type} className="min-w-0 rounded-xl border border-[#DCE4DE] bg-white p-3">
                <div className="flex items-start gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={option.icon} alt="" className="h-8 w-8 shrink-0" />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#1A2E22]">{option.label}</p>
                    <p className="mt-1 truncate text-lg font-semibold text-[#1A2E22]">
                      {reading.value} <span className="text-xs font-normal text-[#7A9186]">{reading.unit}</span>
                    </p>
                  </div>
                </div>
                <p className="mt-3 flex items-center gap-2 text-xs font-medium text-[#108135]"><span className="h-1.5 w-1.5 rounded-full bg-[#108135]" />{vital ? getStatus(vital) : 'No reading'}</p>
                <p className="mt-2 text-[11px] text-[#7A9186]">{vital ? formatReadingMoment(vital.measuredAt) : '—'}</p>
              </article>
            );
          })}
        </div>
      </section>

      <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="min-w-0 rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Latest vitals</h2>
              <p className="mt-1 text-sm text-[#7A9186]">All readings for {new Date(selectedDate).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={onPrint} className="h-10 rounded-lg border border-[#DCE4DE] px-3 text-xs font-medium text-[#1A2E22] transition hover:bg-[#EBF4EE]">↥&nbsp; Print</button>
              <button type="button" onClick={onExport} className="h-10 rounded-lg border border-[#DCE4DE] px-3 text-xs font-medium text-[#1A2E22] transition hover:bg-[#EBF4EE]">↥&nbsp; Export</button>
            </div>
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-xs">
              <thead className="bg-[#F1F6F2] text-[11px] font-semibold uppercase tracking-[0.06em] text-[#1A2E22]">
                <tr><th className="rounded-l-lg px-3 py-3">Time</th><th className="px-3 py-3">Vital</th><th className="px-3 py-3">Value</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Notes</th><th className="px-3 py-3">Recorded by</th><th className="rounded-r-lg px-3 py-3" /></tr>
              </thead>
              <tbody className="divide-y divide-[#E7EEE9]">
                {visibleRows.map((vital) => {
                  const classification = getVitalDisplayClassification(vital);
                  return (
                    <tr key={vital.id} className="align-top cursor-default hover:bg-[#FBFDFB]">
                      <td className="whitespace-nowrap px-3 py-4 font-semibold">{formatTime(vital.measuredAt)}</td>
                      <td className="whitespace-nowrap px-3 py-4">{getVitalTypeLabel(vital.vitalType)}</td>
                      <td className="whitespace-nowrap px-3 py-4">{vital.displayValue}</td>
                      <td className="px-3 py-4"><span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF4EE] px-2.5 py-1 font-medium text-[#108135]"><span className={`h-1.5 w-1.5 rounded-full ${getVitalDotClass(classification?.tone)}`} />{classification?.label ?? 'Normal'}</span></td>
                      <td className="max-w-[150px] px-3 py-4 text-[#5C6D5F]">{stripExpectedVitalNote(vital.notes) || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-4"><span className="block">{vital.loggedByName ?? 'Caregiver'}</span><span className="text-[11px] text-[#7A9186]">Caregiver</span></td>
                      <td className="px-3 py-3"><TableActionsMenu label={`Actions for ${getVitalTypeLabel(vital.vitalType)}`} items={[...(canEdit ? [{ label: 'Edit', onSelect: () => onEdit(vital) }] : []), ...(canDelete ? [{ label: 'Delete', onSelect: () => onDelete(vital.id), disabled: isDeleting, destructive: true }] : [])]} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="mt-5 border-t border-[#DCE4DE] pt-4 text-center">
            {/* A link to the history page, not an `#vitals-history` anchor and not a scroll.
                The anchor pointed at a section this page keeps hidden, so both did nothing. */}
            <Link href="/vitals/history" className="inline-flex text-sm font-semibold text-[#108135] hover:underline">
              View all vitals
            </Link>
            {/* Stated on the page, not only in the download dialog: somebody who never
                exports should still know how long their readings are held. */}
            <p className="mt-2 text-xs leading-5 text-[#789087]">
              Vitals are kept for 120 days. Download anything you need to keep for longer.
            </p>
          </div>
        </section>

        <VitalsTrendChart type={selectedType} trend={trend} isLoading={isTrendLoading} onTypeChange={onTypeChange} />
      </div>

      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-xl font-semibold">Reference Ranges</h2><p className="mt-1 text-sm text-[#7A9186]">For adults</p></div>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {vitalReferenceGuidance.map((reference) => (
            <button
              key={reference.type}
              type="button"
              onClick={() => setSelectedReference(reference)}
              aria-haspopup="dialog"
              aria-label={`View ${reference.label} reference ranges`}
              className="group flex min-w-0 items-center gap-2 rounded-xl border border-[#DCE4DE] bg-white p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:border-[#9CC9AA] hover:bg-[#F7FBF8] hover:shadow-[0_8px_18px_rgba(26,46,34,0.08)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#108135]/30"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={reference.icon} alt="" className="h-8 w-8 shrink-0 transition-transform duration-200 group-hover:scale-105" />
              <span className="min-w-0"><span className="block truncate text-sm font-medium">{reference.label}</span><span className="mt-1 block truncate text-base font-semibold">{reference.value} <span className="text-xs font-normal text-[#7A9186]">{reference.unit}</span></span></span>
            </button>
          ))}
        </div>
        <p className="mt-5 text-xs text-[#7A9186]">For reference only. Always consult your doctor.</p>
        {selectedReference ? (
          <VitalReferenceGuidanceDialog reference={selectedReference} onClose={() => setSelectedReference(null)} />
        ) : null}
      </section>
    </section>
  );
}

function VitalReferenceGuidanceDialog({ reference, onClose }: { reference: VitalReferenceGuidance; onClose: () => void }) {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1A2E22]/45 px-4 py-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="vital-reference-guidance-title"
      onClick={onClose}
    >
      <div
        className="max-h-[calc(100vh-3rem)] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#DCE4DE] bg-white p-5 shadow-2xl sm:p-7"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#108135]">Reference ranges</p>
            <h2 id="vital-reference-guidance-title" className="mt-2 text-2xl font-semibold text-[#1A2E22]">{reference.label}</h2>
            <p className="mt-1 text-sm text-[#7A9186]">For adults · {reference.value} {reference.unit}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reference ranges"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#DCE4DE] text-xl leading-none text-[#5C6D5F] transition hover:bg-[#F1F6F2] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#108135]/30"
          >
            ×
          </button>
        </div>

        {reference.source ? <p className="mt-4 text-xs leading-5 text-[#7A9186]">Source: {reference.source}</p> : null}
        {reference.description ? <p className="mt-4 rounded-xl bg-[#F1F6F2] p-4 text-sm leading-6 text-[#315C42]">{reference.description}</p> : null}

        {reference.rows?.length ? (
          <div className="mt-5 space-y-3">
            {reference.rows.map((row) => (
              <div key={`${row.label}-${row.range}`} className="rounded-xl border border-[#E5ECE7] bg-[#FCFEFC] p-4">
                <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <span className={`inline-flex w-fit items-center rounded-md px-2.5 py-1 text-xs font-semibold ${getVitalToneClass(row.tone)}`}>{row.label}</span>
                  <span className="text-sm font-semibold text-[#1A2E22]">{row.range}</span>
                </div>
                <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">{row.copy}</p>
              </div>
            ))}
          </div>
        ) : null}

        {reference.note ? <p className="mt-4 rounded-xl border border-[#E7D7C8] bg-[#FFF9F3] p-4 text-sm leading-6 text-[#6B594A]">{reference.note}</p> : null}

        <div className="mt-6 border-t border-[#E5ECE7] pt-4">
          <p className="text-xs leading-5 text-[#7A9186]">{vitalReferenceFooter}</p>
          <button
            type="button"
            onClick={onClose}
            className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-[#108135] px-5 text-sm font-semibold text-white transition hover:bg-[#0B6B2C] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#108135]/30 sm:w-auto"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
