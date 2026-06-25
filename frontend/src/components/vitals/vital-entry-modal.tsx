'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  bloodSugarContextOptions,
  bloodSugarUnitOptions,
  getVitalErrorMessage,
  getVitalTypeLabel,
  temperatureUnitOptions,
  toDateTimeLocalValue,
  vitalTypeOptions,
  weightUnitOptions,
} from '@/lib/vitals';
import { useCreateVitalMutation, useUpdateVitalMutation } from '@/store/api/vitalsApi';
import type { BloodSugarContext, BloodSugarUnit, Vital, VitalCreateInput, VitalType } from '@/types/vitals';

const inputClass =
  'w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 placeholder:text-[#8a9a8d] focus:border-[#7BAE8A] focus:ring-2';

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
  return {
    vitalType: vital?.vitalType ?? selectedType,
    measuredAt: toDateTimeLocalValue(vital?.measuredAt),
    notes: vital?.notes ?? '',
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

export function VitalEntryModal({ open, profileId, profileName, selectedType, vital, onClose }: Props) {
  const [createVital, createState] = useCreateVitalMutation();
  const [updateVital, updateState] = useUpdateVitalMutation();
  const [state, setState] = useState<VitalModalState>(() => buildInitialState(selectedType, vital));

  const busy = createState.isLoading || updateState.isLoading;
  const isEdit = Boolean(vital);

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
      notes: state.notes.trim() || undefined,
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
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_24px_60px_rgba(26,46,34,0.2)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">
              {isEdit ? 'Edit vital reading' : 'Log a new vital'}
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
          <section className="space-y-4">
            <div>
              <p className="mb-3 text-sm font-medium text-[#2d4a38]">Vital type</p>
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                {vitalTypeOptions.map((option) => {
                  const selected = state.vitalType === option.value;
                  return (
                    <button
                      key={option.value}
                      type="button"
                      onClick={() => setField('vitalType', option.value)}
                      className={`rounded-2xl border px-4 py-3 text-left transition ${
                        selected ? 'border-[#7BAE8A] bg-[#ebf4ee]' : 'border-[#e8e0d8] bg-[#fbf8f4]'
                      }`}
                    >
                      <span className="block text-sm font-semibold text-[#1a2e22]">{option.label}</span>
                      <span className="mt-1 block text-xs leading-5 text-[#5c6d5f]">{option.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="vital-measured-at">
                Measured at
              </label>
              <input
                id="vital-measured-at"
                type="datetime-local"
                max={toDateTimeLocalValue()}
                value={state.measuredAt}
                onChange={(event) => setField('measuredAt', event.target.value)}
                className={inputClass}
                required
              />
            </div>
          </section>

          <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
            <h3 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">
              {getVitalTypeLabel(state.vitalType)} details
            </h3>

            {state.vitalType === 'blood_pressure' ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="bp-systolic">
                    Systolic
                  </label>
                  <input id="bp-systolic" type="number" value={state.systolic} onChange={(event) => setField('systolic', event.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="bp-diastolic">
                    Diastolic
                  </label>
                  <input id="bp-diastolic" type="number" value={state.diastolic} onChange={(event) => setField('diastolic', event.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="bp-heart-rate">
                    Heart rate
                  </label>
                  <input id="bp-heart-rate" type="number" value={state.heartRate} onChange={(event) => setField('heartRate', event.target.value)} className={inputClass} />
                </div>
              </div>
            ) : null}

            {state.vitalType === 'blood_sugar' ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="bs-value">
                    Value
                  </label>
                  <input id="bs-value" type="number" step="0.01" value={state.bloodSugarValue} onChange={(event) => setField('bloodSugarValue', event.target.value)} className={inputClass} />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="bs-unit">
                    Unit
                  </label>
                  <select id="bs-unit" value={state.bloodSugarUnit} onChange={(event) => setField('bloodSugarUnit', event.target.value as BloodSugarUnit)} className={inputClass}>
                    {bloodSugarUnitOptions.map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="bs-context">
                    Context
                  </label>
                  <select
                    id="bs-context"
                    value={state.bloodSugarContext}
                    onChange={(event) => setField('bloodSugarContext', event.target.value as BloodSugarContext)}
                    className={inputClass}
                  >
                    {bloodSugarContextOptions.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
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
          </section>

          <section className="space-y-4 border-t border-[#E8E0D8] pt-6">
            <div>
              <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor="vital-notes">
                Notes
              </label>
              <textarea
                id="vital-notes"
                rows={4}
                value={state.notes}
                onChange={(event) => setField('notes', event.target.value)}
                className={inputClass}
                placeholder="Caregiver context, symptoms, or what changed around this reading..."
              />
            </div>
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
