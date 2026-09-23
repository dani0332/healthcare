'use client';

import { useMemo, useState } from 'react';
import { getVitalDisplayClassification, getVitalDotClass, getVitalTypeLabel, stripExpectedVitalNote } from '@/lib/vitals';
import type { Vital, VitalType } from '@/types/vitals';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { ThemedSelect } from '@/components/shared/themed-select';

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
  onExport: () => void;
  onEdit: (vital: Vital) => void;
  onDelete: (vitalId: string) => void;
  isDeleting?: boolean;
};

const snapshotOptions: Array<{ type: VitalType | 'respiration'; label: string; icon: string }> = [
  { type: 'blood_pressure', label: 'Blood Pressure', icon: '/images/dashboard/BloodPressure.svg' },
  { type: 'blood_sugar', label: 'Blood Sugar', icon: '/images/dashboard/BloodSugar.svg' },
  { type: 'heart_rate', label: 'Heart Rate', icon: '/images/dashboard/HeartRate.svg' },
  { type: 'temperature', label: 'Temperature', icon: '/images/dashboard/Temperature.svg' },
  { type: 'spo2', label: 'Oxygen (SpO₂)', icon: '/images/dashboard/Oxygen.svg' },
  { type: 'respiration', label: 'Respiration Rate', icon: '/images/dashboard/RespirationRate.svg' },
];

const rangeOptions: Array<{ value: '30' | '90' | 'all'; label: string }> = [
  { value: '30', label: 'Daily' },
  { value: '90', label: 'Weekly' },
  { value: 'all', label: 'Custom Range' },
];

function formatTime(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? '—' : date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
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
  activeProfileId,
  profiles,
  vitals,
  selectedType,
  trendRange,
  onProfileChange,
  onTypeChange,
  onTrendRangeChange,
  onLogVital,
  onExport,
  onEdit,
  onDelete,
  isDeleting = false,
}: Props) {
  const [activeAddTab, setActiveAddTab] = useState<'one' | 'multiple'>('one');
  const [selectedDate, setSelectedDate] = useState(() => new Date().toISOString().slice(0, 10));

  const latestVitals = useMemo(
    () => [...vitals].sort((left, right) => new Date(right.measuredAt).getTime() - new Date(left.measuredAt).getTime()),
    [vitals],
  );

  const selectedProfile = profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0];
  const selectedVitalIcon = snapshotOptions.find((option) => option.type === selectedType)?.icon;
  const visibleRows = latestVitals.slice(0, 5);

  return (
    <section className="space-y-6 rounded-[1.75rem] bg-[#fbfdfb] p-1 text-[#1A2E22] sm:p-2">
      <header className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-[-0.03em] text-[#1A2E22] sm:text-4xl">Vitals</h1>
          <p className="mt-2 text-base text-[#7A9186] sm:text-lg">Track record vital signs to keep the care team informed</p>
        </div>
        <div className="grid w-full gap-3 sm:grid-cols-2 xl:w-auto xl:min-w-[410px]">
          <div className="relative">
            <svg className="pointer-events-none absolute left-4 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#1A2E22]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <circle cx="12" cy="8" r="3.25" />
              <path d="M5.5 20c.7-3.2 2.8-5 6.5-5s5.8 1.8 6.5 5" strokeLinecap="round" />
            </svg>
            <ThemedSelect
              ariaLabel="Select profile"
              value={selectedProfile?.id ?? ''}
              options={profiles.length ? profiles.map((profile) => ({ value: profile.id, label: profile.label })) : [{ value: '', label: 'No profile' }]}
              onChange={onProfileChange}
              variant="field"
              menuWidth={220}
              className="h-12 min-h-0 rounded-xl border-[#DCE4DE] !bg-white py-2.5 pl-11 pr-4 font-medium text-[#1A2E22] hover:border-[#108135] hover:!bg-white focus:ring-4 focus:ring-[#108135]/10"
            />
          </div>
          <label className="relative block">
            <span className="sr-only">Select date</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="h-12 w-full rounded-xl border border-[#DCE4DE] bg-white px-4 text-sm font-medium text-[#1A2E22] outline-none transition focus:border-[#16803B] focus:ring-4 focus:ring-[#16803B]/10"
            />
          </label>
        </div>
      </header>

      <div className="flex flex-wrap gap-3">
        {rangeOptions.map((range) => (
          <button
            key={range.value}
            type="button"
            onClick={() => onTrendRangeChange(range.value)}
            className={`inline-flex h-12 items-center justify-center rounded-lg border px-5 text-sm font-semibold transition ${
              trendRange === range.value ? 'border-[#108135] bg-[#108135] text-white' : 'border-[#1A2E22] bg-white text-[#1A2E22] hover:border-[#108135] hover:text-[#108135]'
            }`}
          >
            {range.label}
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold sm:text-2xl">Today&apos;s Snapshot</h2>
            <p className="mt-1 text-sm text-[#7A9186]">Latest readings for today</p>
          </div>
          <p className="text-sm font-medium text-[#1A2E22]">↻ &nbsp;Last Updated: {formatTime(latestVitals[0]?.measuredAt ?? '')}</p>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6">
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
                <p className="mt-2 text-[11px] text-[#7A9186]">{vital ? formatTime(vital.measuredAt) : '—'}</p>
              </article>
            );
          })}
        </div>
      </section>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)]">
        <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
          <h2 className="text-xl font-semibold">Add Vitals</h2>
          <p className="mt-1 text-sm text-[#7A9186]">Record a new vital reading</p>
          <div className="mt-5 flex w-full max-w-sm rounded-lg border border-[#BFD8C7] text-sm font-medium">
            <button type="button" onClick={() => setActiveAddTab('one')} className={`flex-1 rounded-l-lg px-3 py-2.5 ${activeAddTab === 'one' ? 'bg-[#F1F6F2] text-[#108135]' : 'text-[#1A2E22]'}`}>Add One Vital</button>
            <button type="button" onClick={() => setActiveAddTab('multiple')} className={`flex-1 rounded-r-lg border-l border-[#BFD8C7] px-3 py-2.5 ${activeAddTab === 'multiple' ? 'bg-[#F1F6F2] text-[#108135]' : 'text-[#1A2E22]'}`}>Add Multiple Vital</button>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
            <label className="block">
              <span className="text-sm font-semibold">Select Vital</span>
              <div className="relative mt-2">
                {selectedVitalIcon ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={selectedVitalIcon} alt="" className="pointer-events-none absolute left-3 top-1/2 z-10 h-8 w-8 -translate-y-1/2" />
                ) : null}
                <ThemedSelect
                  ariaLabel="Select vital"
                  value={selectedType}
                  options={snapshotOptions
                    .filter((option): option is { type: VitalType; label: string; icon: string } => option.type !== 'respiration')
                    .map((option) => ({ value: option.type, label: option.label }))}
                  onChange={(value) => onTypeChange(value as VitalType)}
                  variant="field"
                  menuWidth={220}
                  className="h-14 min-h-0 rounded-lg border-[#DCE4DE] !bg-white py-2.5 pl-14 pr-4 text-[#1A2E22] hover:border-[#108135] hover:!bg-white focus:ring-4 focus:ring-[#108135]/10"
                />
              </div>
            </label>
            <label className="block">
              <span className="text-sm font-semibold">Value</span>
              <input type="text" placeholder="e.g. 75" className="mt-2 h-14 w-full rounded-lg border border-[#DCE4DE] bg-white px-4 text-sm outline-none placeholder:text-[#8EA098] focus:border-[#108135] focus:ring-4 focus:ring-[#108135]/10" />
            </label>
          </div>
          <label className="mt-5 block">
            <span className="text-sm font-semibold">Notes <span className="font-normal text-[#7A9186]">(optional)</span></span>
            <textarea rows={3} placeholder="Add any notes..." className="mt-2 w-full resize-none rounded-lg border border-[#DCE4DE] bg-white px-4 py-3 text-sm outline-none placeholder:text-[#8EA098] focus:border-[#108135] focus:ring-4 focus:ring-[#108135]/10" />
          </label>
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={onLogVital} className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#108135] px-6 text-sm font-semibold text-white transition hover:bg-[#0b6b2c]">
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M8 3v10M3 8h10" strokeLinecap="round" />
              </svg>
              Save Vital
            </button>
          </div>
        </section>

        <section className="min-w-0 rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-semibold">Today&apos;s Recorded Vitals</h2>
              <p className="mt-1 text-sm text-[#7A9186]">All readings for {new Date(selectedDate).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' })}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" className="h-10 rounded-lg border border-[#DCE4DE] px-3 text-xs font-medium text-[#1A2E22]">⌕&nbsp; Search vitals...</button>
              <button type="button" className="h-10 rounded-lg border border-[#DCE4DE] px-3 text-xs font-medium text-[#1A2E22]">⇩&nbsp; Filters</button>
              <button type="button" onClick={onExport} className="h-10 rounded-lg border border-[#DCE4DE] px-3 text-xs font-medium text-[#1A2E22]">↥&nbsp; Export</button>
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
                    <tr key={vital.id} className="align-top hover:bg-[#FBFDFB]">
                      <td className="whitespace-nowrap px-3 py-4 font-semibold">{formatTime(vital.measuredAt)}</td>
                      <td className="whitespace-nowrap px-3 py-4">{getVitalTypeLabel(vital.vitalType)}</td>
                      <td className="whitespace-nowrap px-3 py-4">{vital.displayValue}</td>
                      <td className="px-3 py-4"><span className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF4EE] px-2.5 py-1 font-medium text-[#108135]"><span className={`h-1.5 w-1.5 rounded-full ${getVitalDotClass(classification?.tone)}`} />{classification?.label ?? 'Normal'}</span></td>
                      <td className="max-w-[150px] px-3 py-4 text-[#5C6D5F]">{stripExpectedVitalNote(vital.notes) || '—'}</td>
                      <td className="whitespace-nowrap px-3 py-4"><span className="block">{vital.loggedByName ?? 'Caregiver'}</span><span className="text-[11px] text-[#7A9186]">Caregiver</span></td>
                      <td className="px-3 py-3"><TableActionsMenu label={`Actions for ${getVitalTypeLabel(vital.vitalType)}`} items={[{ label: 'Edit', onSelect: () => onEdit(vital) }, { label: 'Delete', onSelect: () => onDelete(vital.id), disabled: isDeleting, destructive: true }]} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <a href="#vitals-history" className="mt-4 block text-center text-sm font-semibold text-[#108135] hover:underline">View All Vitals</a>
        </section>
      </div>

      <section className="rounded-2xl border border-[#DCE4DE] bg-white p-4 sm:p-6">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div><h2 className="text-xl font-semibold">Reference Ranges</h2><p className="mt-1 text-sm text-[#7A9186]">For adults</p></div>
          <p className="text-sm font-medium text-[#1A2E22]">↻ &nbsp;Last Updated: {formatTime(latestVitals[0]?.measuredAt ?? '')}</p>
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          {[
            ['Heart Rate', '60 - 100', 'bpm', '/images/dashboard/HeartRate.svg'],
            ['Blood Sugar', '70 - 140', 'mg/dL', '/images/dashboard/BloodSugar.svg'],
            ['Temperature', '97.0 - 99.5', '°F', '/images/dashboard/Temperature.svg'],
            ['Oxygen', '95 - 100', 'SpO₂', '/images/dashboard/Oxygen.svg'],
            ['Respiration Rate', '12 - 20', '/min', '/images/dashboard/RespirationRate.svg'],
          ].map(([label, value, unit, icon]) => (
            <div key={label} className="flex items-center gap-2 rounded-xl border border-[#DCE4DE] p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={icon} alt="" className="h-8 w-8 shrink-0" />
              <div className="min-w-0"><p className="truncate text-sm font-medium">{label}</p><p className="mt-1 text-base font-semibold">{value} <span className="text-xs font-normal text-[#7A9186]">{unit}</span></p></div>
            </div>
          ))}
        </div>
        <p className="mt-5 text-xs text-[#7A9186]">For reference only. Always consult your doctor.</p>
      </section>
    </section>
  );
}
