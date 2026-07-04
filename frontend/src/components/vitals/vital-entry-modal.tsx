'use client';

import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import {
  bloodSugarContextOptions,
  bloodSugarUnitOptions,
  classifyBloodPressureReading,
  classifyBloodSugarReading,
  getVitalErrorMessage,
  getVitalToneHex,
  getVitalTypeLabel,
  temperatureUnitOptions,
  toDateTimeLocalValue,
  weightUnitOptions,
} from '@/lib/vitals';
import { useCreateVitalMutation, useUpdateVitalMutation } from '@/store/api/vitalsApi';
import type { BloodSugarContext, BloodSugarUnit, Vital, VitalCreateInput, VitalType } from '@/types/vitals';

const inputClass =
  'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2';
const mvpInputClass =
  'w-full rounded-xl border border-[#E8E0D8] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A] focus:ring-2 focus:ring-[#7BAE8A]/20';

type VitalModalState = {
  vitalType: VitalType;
  measuredAt: string;
  notes: string;
  systolic: string;
  diastolic: string;
  heartRate: string;
  bloodSugarValue: string;
  bloodSugarUnit: BloodSugarUnit;
  bloodSugarContext: BloodSugarContext;
  weightValue: string;
  weightUnit: string;
  temperatureValue: string;
  temperatureUnit: string;
  genericValue: string;
  expectedRange: boolean;
};

type Props = {
  open: boolean;
  profileId: string;
  profileName?: string | null;
  selectedType: VitalType;
  vital?: Vital | null;
  onClose: () => void;
};

function buildInitialState(selectedType: VitalType, vital?: Vital | null): VitalModalState {
  const rawNotes = vital?.notes ?? '';
  const expectedRange = rawNotes.trimStart().startsWith('[expected]');
  const notes = expectedRange ? rawNotes.replace(/^\s*\[expected\]\s*/, '') : rawNotes;

  return {
    vitalType: vital?.vitalType ?? selectedType,
    measuredAt: toDateTimeLocalValue(vital?.measuredAt),
    notes,
    systolic: vital?.systolic != null ? String(vital.systolic) : '',
    diastolic: vital?.diastolic != null ? String(vital.diastolic) : '',
    heartRate: vital?.heartRate != null ? String(vital.heartRate) : '',
    bloodSugarValue: vital?.bloodSugarValue != null ? String(vital.bloodSugarValue) : '',
    bloodSugarUnit: vital?.bloodSugarUnit ?? 'mg/dL',
    bloodSugarContext: vital?.bloodSugarContext ?? 'random',
    weightValue: vital?.weightValue != null ? String(vital.weightValue) : '',
    weightUnit: vital?.weightUnit ?? 'lbs',
    temperatureValue: vital?.temperatureValue != null ? String(vital.temperatureValue) : '',
    temperatureUnit: vital?.temperatureUnit ?? 'F',
    genericValue:
      vital?.genericValue ??
      (vital?.vitalType === 'weight' && vital.weightValue != null
        ? String(vital.weightValue)
        : vital?.vitalType === 'temperature' && vital.temperatureValue != null
          ? String(vital.temperatureValue)
          : vital?.oxygenSaturation != null
            ? String(vital.oxygenSaturation)
            : ''),
    expectedRange,
  };
}

function parseOptionalNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) {
    return undefined;
  }

  const parsed = Number(trimmed);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function VitalAdvisoryCard({
  title,
  detail,
  warning,
  tone,
}: {
  title: string;
  detail: string;
  warning?: string;
  tone: ReturnType<typeof classifyBloodPressureReading>['tone'];
}) {
  const color = getVitalToneHex(tone);

  return (
    <div className="rounded-2xl border px-4 py-4 text-sm" style={{ borderColor: color, backgroundColor: `${color}18` }}>
      <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium" style={{ color }}>
        {title}
      </p>
      <p className="mt-1 text-[#1A2E22]">{detail}</p>
      {warning ? <p className="mt-2 font-medium" style={{ color }}>{warning}</p> : null}
      <p className="mt-3 text-xs leading-relaxed text-[#5C6D5F]">For reference only. Consult your doctor for medical advice.</p>
    </div>
  );
}

export function VitalEntryModal({ open, profileId, profileName, selectedType, vital, onClose }: Props) {
  const [createVital, createState] = useCreateVitalMutation();
  const [updateVital, updateState] = useUpdateVitalMutation();
  const [state, setState] = useState<VitalModalState>(() => buildInitialState(selectedType, vital));

  const busy = createState.isLoading || updateState.isLoading;
  const isEdit = Boolean(vital);

  const advisory = useMemo(() => {
    if (state.vitalType === 'blood_pressure') {
      const systolic = parseOptionalNumber(state.systolic);
      const diastolic = parseOptionalNumber(state.diastolic);
      if (systolic == null || diastolic == null) return null;

      const classification = classifyBloodPressureReading(systolic, diastolic);
      if (state.expectedRange && classification.bucket !== 'crisis') {
        return {
          key: 'blood-pressure',
          title: 'Within expected range',
          detail: `Reading ${systolic}/${diastolic} mmHg is marked as within the personal target set by their doctor.`,
          warning: 'Use this only if their doctor has set a personal target that differs from standard guidelines.',
          tone: 'green' as const,
        };
      }

      return {
        key: 'blood-pressure',
        title: classification.label,
        detail: `Reading ${systolic}/${diastolic} mmHg — AHA-style reference category for adults.`,
        warning:
          classification.bucket === 'crisis'
            ? 'Seek medical attention immediately if you have symptoms or this reading is confirmed.'
            : classification.bucket === 'normal'
              ? 'This reading is within the standard reference range.'
              : undefined,
        tone: classification.tone,
      };
    }

    if (state.vitalType === 'blood_sugar') {
      const value = parseOptionalNumber(state.bloodSugarValue);
      if (value == null) return null;

      const classification = classifyBloodSugarReading(value, state.bloodSugarUnit, state.bloodSugarContext);
      if (state.expectedRange) {
        return {
          key: 'blood-sugar',
          title: 'Within expected range',
          detail: `About ${Math.round(classification.mgDl)} mg/dL equivalent is marked as within the personal target set by their doctor.`,
          warning: 'Use this only if their doctor has set a personal target that differs from standard guidelines.',
          tone: 'green' as const,
        };
      }

      return {
        key: 'blood-sugar',
        title: classification.label,
        detail: `About ${Math.round(classification.mgDl)} mg/dL equivalent — ADA-oriented reference for screening education (not a diagnosis).`,
        warning:
          classification.bucket === 'low' || classification.bucket === 'high'
            ? 'Seek medical attention immediately if you have symptoms or this reading is confirmed.'
            : classification.bucket === 'normal'
              ? 'This reading is within the standard reference range.'
              : undefined,
        tone: classification.tone,
      };
    }

    return null;
  }, [state.bloodSugarContext, state.bloodSugarUnit, state.bloodSugarValue, state.diastolic, state.expectedRange, state.systolic, state.vitalType]);

  useEffect(() => {
    if (open) {
      setState(buildInitialState(selectedType, vital));
    }
  }, [open, selectedType, vital]);

  if (!open) {
    return null;
  }

  function setField<K extends keyof VitalModalState>(key: K, value: VitalModalState[K]) {
    setState((current) => ({ ...current, [key]: value }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const payload: VitalCreateInput = {
      profileId,
      vitalType: state.vitalType,
      measuredAt: new Date(state.measuredAt).toISOString(),
      notes: state.expectedRange
        ? `[expected]${state.notes.trim() ? ` ${state.notes.trim()}` : ''}`
        : state.notes.trim() || undefined,
    };

    switch (state.vitalType) {
      case 'blood_pressure':
        payload.systolic = parseOptionalNumber(state.systolic);
        payload.diastolic = parseOptionalNumber(state.diastolic);
        payload.heartRate = parseOptionalNumber(state.heartRate);
        break;
      case 'blood_sugar':
        payload.bloodSugarValue = parseOptionalNumber(state.bloodSugarValue);
        payload.bloodSugarUnit = state.bloodSugarUnit;
        payload.bloodSugarContext = state.bloodSugarContext;
        break;
      case 'weight':
        payload.genericValue = state.genericValue.trim() || undefined;
        payload.weightUnit = state.weightUnit;
        break;
      case 'temperature':
        payload.genericValue = state.genericValue.trim() || undefined;
        payload.temperatureUnit = state.temperatureUnit;
        break;
      case 'spo2':
      case 'oxygen':
        payload.genericValue = state.genericValue.trim() || undefined;
        break;
      case 'heart_rate':
        payload.heartRate = parseOptionalNumber(state.heartRate);
        break;
    }

    try {
      if (isEdit && vital) {
        await updateVital({ vitalId: vital.id, data: payload }).unwrap();
        toast.success('Vital updated.');
      } else {
        await createVital(payload).unwrap();
        toast.success('Vital saved.');
      }
      onClose();
    } catch (error) {
      toast.error(getVitalErrorMessage(error, 'Could not save this vital right now.'));
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1a2e22]/45 px-4 py-8 backdrop-blur-sm">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_24px_60px_rgba(26,46,34,0.2)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1a2e22]">
              {isEdit ? `Edit ${getVitalTypeLabel(state.vitalType).toLowerCase()}` : `Log ${getVitalTypeLabel(state.vitalType).toLowerCase()}`}
            </h2>
            <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
              This reading will be attached to {profileName ?? 'the active care profile'}.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-8 space-y-8">
          <section className="space-y-5">
            <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">
              {getVitalTypeLabel(state.vitalType)} details
            </h3>

            {state.vitalType === 'blood_pressure' ? (
              <>
                <div className="flex flex-wrap items-end justify-center gap-3 sm:gap-6">
                  <div className="flex flex-col items-center">
                    <label className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]" htmlFor="bp-systolic">
                      Systolic
                    </label>
                    <input
                      id="bp-systolic"
                      inputMode="numeric"
                      type="number"
                      value={state.systolic}
                      onChange={(event) => setField('systolic', event.target.value)}
                      className="mt-1 w-[120px] rounded-2xl border-2 border-[#E8E0D8] bg-[#FDF8F4] py-4 text-center font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
                      aria-label="Systolic pressure"
                    />
                  </div>
                  <span className="pb-4 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-light text-[#8A9A8D]">/</span>
                  <div className="flex flex-col items-center">
                    <label className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]" htmlFor="bp-diastolic">
                      Diastolic
                    </label>
                    <input
                      id="bp-diastolic"
                      inputMode="numeric"
                      type="number"
                      value={state.diastolic}
                      onChange={(event) => setField('diastolic', event.target.value)}
                      className="mt-1 w-[120px] rounded-2xl border-2 border-[#E8E0D8] bg-[#FDF8F4] py-4 text-center font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
                      aria-label="Diastolic pressure"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bp-heart-rate">
                    Heart rate (optional)
                  </label>
                  <input
                    id="bp-heart-rate"
                    inputMode="numeric"
                    type="number"
                    value={state.heartRate}
                    onChange={(event) => setField('heartRate', event.target.value)}
                    className={`${mvpInputClass} mt-1 max-w-xs`}
                    placeholder="bpm"
                  />
                </div>
              </>
            ) : null}

            {state.vitalType === 'blood_sugar' ? (
              <>
                <div>
                  <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bs-value">
                    Glucose value
                  </label>
                  <input
                    id="bs-value"
                    inputMode="decimal"
                    type="number"
                    step="0.01"
                    value={state.bloodSugarValue}
                    onChange={(event) => setField('bloodSugarValue', event.target.value)}
                    className="mt-1 w-full max-w-xs rounded-2xl border-2 border-[#E8E0D8] bg-[#FDF8F4] py-3 text-center font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
                  />
                </div>

                <div className="flex flex-wrap gap-2">
                  {bloodSugarUnitOptions.map((unit) => (
                    <button
                      key={unit}
                      type="button"
                      onClick={() => setField('bloodSugarUnit', unit)}
                      className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
                        state.bloodSugarUnit === unit ? 'bg-[#7BAE8A] text-white' : 'border border-[#E8E0D8] bg-white text-[#5C6D5F]'
                      }`}
                    >
                      {unit}
                    </button>
                  ))}
                </div>

                <div>
                  <label className="text-sm font-medium text-[#2d4a38]" htmlFor="bs-context">
                    Context
                  </label>
                  <select
                    id="bs-context"
                    value={state.bloodSugarContext}
                    onChange={(event) => setField('bloodSugarContext', event.target.value as BloodSugarContext)}
                    className={`${mvpInputClass} mt-1`}
                  >
                    {bloodSugarContextOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : null}

            {state.vitalType === 'weight' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="weight-value">
                    Weight
                  </label>
                  <input id="weight-value" type="number" step="0.01" value={state.genericValue} onChange={(event) => setField('genericValue', event.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="weight-unit">
                    Unit
                  </label>
                  <select id="weight-unit" value={state.weightUnit} onChange={(event) => setField('weightUnit', event.target.value)} className={inputClass}>
                    {weightUnitOptions.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}

            {state.vitalType === 'temperature' ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="temperature-value">
                    Temperature
                  </label>
                  <input
                    id="temperature-value"
                    type="number"
                    step="0.01"
                    value={state.genericValue}
                    onChange={(event) => setField('genericValue', event.target.value)}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="temperature-unit">
                    Unit
                  </label>
                  <select
                    id="temperature-unit"
                    value={state.temperatureUnit}
                    onChange={(event) => setField('temperatureUnit', event.target.value)}
                    className={inputClass}
                  >
                    {temperatureUnitOptions.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}

            {state.vitalType === 'spo2' || state.vitalType === 'oxygen' ? (
              <div>
                <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="oxygen-saturation">
                  SpO2 percentage
                </label>
                <input
                  id="oxygen-saturation"
                  type="number"
                  value={state.genericValue}
                  onChange={(event) => setField('genericValue', event.target.value)}
                  className={inputClass}
                />
              </div>
            ) : null}

            {state.vitalType === 'heart_rate' ? (
              <div>
                <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="heart-rate-value">
                  Heart rate (BPM)
                </label>
                <input id="heart-rate-value" type="number" value={state.heartRate} onChange={(event) => setField('heartRate', event.target.value)} className={inputClass} />
              </div>
            ) : null}

            <div>
              <label className="text-sm font-medium text-[#2d4a38]" htmlFor="vital-measured-at">
                Date &amp; time
              </label>
              <input
                id="vital-measured-at"
                type="datetime-local"
                max={toDateTimeLocalValue()}
                value={state.measuredAt}
                onChange={(event) => setField('measuredAt', event.target.value)}
                className={`${mvpInputClass} mt-1`}
                required
              />
            </div>
          </section>

          <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
            <div>
              <label className="text-sm font-medium text-[#2d4a38]" htmlFor="vital-notes">
                Notes
              </label>
              <textarea
                id="vital-notes"
                rows={4}
                value={state.notes}
                onChange={(event) => setField('notes', event.target.value)}
                className={`${mvpInputClass} mt-1`}
                placeholder="Caregiver context, symptoms, or what changed around this reading..."
              />
            </div>

            {state.vitalType === 'blood_pressure' || state.vitalType === 'blood_sugar' ? (
              <label className="flex cursor-pointer items-start gap-3">
                <input
                  type="checkbox"
                  checked={state.expectedRange}
                  onChange={(event) => setField('expectedRange', event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-[#E8E0D8] accent-[#7BAE8A]"
                />
                <span className="text-sm leading-snug text-[#5C6D5F]">
                  This reading is within my expected range
                  <span className="mt-0.5 block text-xs text-[#8A9A8D]">
                    Use this if your doctor has set a personal target that differs from standard guidelines.
                  </span>
                </span>
              </label>
            ) : null}

            {advisory ? (
              <VitalAdvisoryCard title={advisory.title} detail={advisory.detail} warning={advisory.warning} tone={advisory.tone} />
            ) : null}
          </section>

          <div className="flex flex-wrap justify-end gap-3 border-t border-[#E8E0D8] pt-6">
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-[#e6ddd3] px-5 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? 'Saving…' : isEdit ? 'Update vital' : 'Save vital'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
