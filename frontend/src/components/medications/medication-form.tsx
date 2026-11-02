'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { getMedicationErrorMessage, stripMedicationSectionNumber } from '@/lib/medications';
import { medicationRoutes } from '@/lib/routes';
import { MedicationNameCombobox } from '@/components/medications/medication-name-combobox';
import { ThemedSelect, type ThemedSelectOption } from '@/components/shared/themed-select';
import { useCreateMedicationMutation, useGetMedicationFrequenciesQuery, useLazyGetMedicationDetailsQuery, useUpdateMedicationMutation } from '@/store/api/medicationsApi';
import type { Medication } from '@/types/medications';

const fieldClass =
  'w-full rounded-lg border border-[#DCE8E0] bg-white px-4 py-3 text-sm leading-6 text-[#1A2E22] outline-none placeholder:text-[#789087] transition focus:border-[#108135] focus:ring-2 focus:ring-[#108135]/15 disabled:cursor-not-allowed disabled:opacity-60';
const readOnlyFieldClass =
  'w-full rounded-lg border border-[#D7E5DA] bg-[#F6FAF7] px-4 py-3 text-sm leading-6 text-[#1A2E22] outline-none';
const unavailableMedicationDetailsPlaceholder = 'No information available. Please consult a physician.';

type MedicationFormMode = 'create' | 'edit';

type MedicationEditorState = {
  name: string;
  dosage: string;
  frequency: string;
  prescribingDoctor: string;
  pharmacy: string;
  refillDate: string;
  startDate: string;
  endDate: string;
  refillsRemaining: string;
  prescriptionNumber: string;
  uses: string;
  sideEffects: string;
  notes: string;
  isActive: boolean;
  needsReview: boolean;
};

type Props = {
  mode: MedicationFormMode;
  profileId: string;
  profileName?: string | null;
  medication?: Medication;
};

/** Local-date `YYYY-MM-DD`. `toISOString` would shift the day for anyone behind UTC. */
function toDateInputValue(value: Date) {
  const month = `${value.getMonth() + 1}`.padStart(2, '0');
  const day = `${value.getDate()}`.padStart(2, '0');
  return `${value.getFullYear()}-${month}-${day}`;
}

/**
 * Steps a date-input value by whole days.
 *
 * Built from the parts rather than by adding milliseconds, so a course that crosses a
 * daylight-saving boundary still lands on the right calendar day.
 */
function addDaysToDateInput(value: string, days: number) {
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  const next = new Date(year, month - 1, day);
  next.setDate(next.getDate() + days);
  return toDateInputValue(next);
}

/**
 * How many calendar days a course covers, counting both ends — a course that starts and
 * ends on the same day is one day long.
 *
 * Inclusive on purpose, and it has to be: the form sends the end date at 23:59:59, so the
 * server sees a span of (days - 1) + 0.99999. Counting exclusively would make a "30 days"
 * preset land at 30.99 days on the server and be refused by any frequency capped at 30.
 * Inclusive counting makes each preset fit its cap exactly.
 */
function courseLength(start: string, end: string) {
  if (!start || !end) return null;
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return null;
  const from = new Date(sy, sm - 1, sd);
  const to = new Date(ey, em - 1, ed);
  // Rounded, not truncated: an hour of daylight-saving drift must not turn 30 days into 29.
  return Math.round((to.getTime() - from.getTime()) / 86400000) + 1;
}

const DURATION_PRESETS = [
  { days: 7, label: '7 days' },
  { days: 14, label: '14 days' },
  { days: 30, label: '30 days' },
  { days: 60, label: '60 days' },
  { days: 90, label: '90 days' },
] as const;

function localDateToDateTime(value: string, endOfDay = false) {
  if (!value) return undefined;

  return `${value}T${endOfDay ? '23:59:59' : '00:00:00'}`;
}

function buildInitialState(medication?: Medication): MedicationEditorState {
  const dateFromSchedule = (value: string | null | undefined) => value ? value.slice(0, 10) : '';
  return {
    name: medication?.name ?? '',
    dosage: medication?.dosage ?? '',
    frequency: medication?.frequency ?? '',
    prescribingDoctor: medication?.prescribingDoctor ?? '',
    pharmacy: medication?.pharmacy ?? '',
    refillDate: medication?.refillDate ?? '',
    startDate: medication?.startDate ?? dateFromSchedule(medication?.startAt),
    endDate: medication?.endDate ?? dateFromSchedule(medication?.endAt),
    refillsRemaining: medication?.refillsRemaining != null ? String(medication.refillsRemaining) : '',
    prescriptionNumber: medication?.prescriptionNumber ?? '',
    uses: stripMedicationSectionNumber(medication?.uses),
    sideEffects: stripMedicationSectionNumber(medication?.sideEffects),
    notes: medication?.notes ?? '',
    isActive: medication?.isActive ?? true,
    needsReview: medication?.needsReview ?? false,
  };
}

export function MedicationForm({ mode, profileId, profileName, medication }: Props) {
  // The earliest start the server will accept for a schedule that does not have one yet.
  // Offered as the picker's floor so a past date cannot be chosen and then rejected — which
  // is how this was being hit during onboarding.
  const todayDateValue = new Date().toLocaleDateString('en-CA');
  // An existing schedule keeps whatever start it has: a medication begun three weeks ago is
  // a fact about the past, and marking its own stored value invalid would be nonsense.
  const scheduleStartFloor = medication?.startAt ? undefined : todayDateValue;
  const router = useRouter();
  const [createMedication, createState] = useCreateMedicationMutation();
  const [updateMedication, updateState] = useUpdateMedicationMutation();
  const [getMedicationDetails, medicationDetailsState] = useLazyGetMedicationDetailsQuery();
  const { data: frequencyData } = useGetMedicationFrequenciesQuery();
  const [state, setState] = useState<MedicationEditorState>(() => buildInitialState(medication));
  const [unavailableDetails, setUnavailableDetails] = useState({ uses: false, sideEffects: false });
  const lastDetailsLookupRef = useRef('');
  const currentMedicationNameRef = useRef(state.name.trim());

  const busy = createState.isLoading || updateState.isLoading;
  const initialSnapshot = useMemo(() => JSON.stringify(buildInitialState(medication)), [medication]);
  const currentSnapshot = useMemo(() => JSON.stringify(state), [state]);
  const hasUnsavedChanges = mode === 'edit' ? initialSnapshot !== currentSnapshot : false;
  const frequencyOptions = frequencyData?.frequencies ?? [];
  const frequencySelectOptions = useMemo<ThemedSelectOption<string>[]>(
    () => frequencyOptions.map((option) => ({ value: option.key, label: option.label })),
    [frequencyOptions],
  );
  const selectedFrequencyKey = useMemo(
    () => frequencyOptions.find(
      (option) => option.key === state.frequency || option.label.toLowerCase() === state.frequency.trim().toLowerCase(),
    )?.key ?? '',
    [frequencyOptions, state.frequency],
  );

  useEffect(() => {
    if (mode !== 'edit' || !hasUnsavedChanges || busy) {
      return;
    }

    const beforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    const clickCapture = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const anchor = target?.closest('a');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#')) return;
      const sameOrigin = href.startsWith('/') || href.startsWith(window.location.origin);
      if (!sameOrigin) return;
      const confirmed = window.confirm('You have unsaved changes. Leave this page anyway?');
      if (!confirmed) {
        event.preventDefault();
        event.stopPropagation();
      }
    };

    window.addEventListener('beforeunload', beforeUnload);
    window.addEventListener('click', clickCapture, true);

    return () => {
      window.removeEventListener('beforeunload', beforeUnload);
      window.removeEventListener('click', clickCapture, true);
    };
  }, [busy, hasUnsavedChanges, mode]);

  useEffect(() => {
    if (medication) {
      setState(buildInitialState(medication));
      setUnavailableDetails({ uses: false, sideEffects: false });
    }
  }, [medication]);

  useEffect(() => {
    currentMedicationNameRef.current = state.name.trim();
  }, [state.name]);

  function applyMedicationDetails(lookupName: string, details?: { uses?: string | null; sideEffects?: string | null }) {
    const uses = stripMedicationSectionNumber(details?.uses);
    const sideEffects = stripMedicationSectionNumber(details?.sideEffects);

    if (currentMedicationNameRef.current !== lookupName) {
      return;
    }

    setState((current) => {
      if (current.name.trim() !== lookupName) {
        return current;
      }

      return {
        ...current,
        uses,
        sideEffects,
      };
    });

    setUnavailableDetails({ uses: !uses, sideEffects: !sideEffects });
  }

  useEffect(() => {
    const name = state.name.trim();
    if (name.length < 2) {
      setUnavailableDetails({ uses: false, sideEffects: false });
      return;
    }

    if (lastDetailsLookupRef.current === name) {
      return;
    }

    const timer = window.setTimeout(() => {
      lastDetailsLookupRef.current = name;
      void getMedicationDetails(name)
        .unwrap()
        .then((details) => {
          applyMedicationDetails(name, details ?? undefined);
        })
        .catch(() => {
          applyMedicationDetails(name);
          // OpenFDA enrichment is optional; these read-only fields remain blank if unavailable.
        });
    }, 650);

    return () => window.clearTimeout(timer);
  }, [getMedicationDetails, state.name]);

  function setField<K extends keyof MedicationEditorState>(key: K, value: MedicationEditorState[K]) {
    setState((current) => ({ ...current, [key]: value }));
  }

  function setMedicationName(value: string) {
    setUnavailableDetails({ uses: false, sideEffects: false });
    setField('name', value);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const trimmedName = state.name.trim();
    if (!trimmedName) {
      toast.error('Please enter a medication name.');
      return;
    }

    const refillsRemaining =
      state.refillsRemaining.trim().length > 0 ? Number.parseInt(state.refillsRemaining.trim(), 10) : null;

    if (refillsRemaining != null && (Number.isNaN(refillsRemaining) || refillsRemaining < 0 || refillsRemaining > 99)) {
      toast.error('Refills remaining must be between 0 and 99.');
      return;
    }

    const startDate = state.startDate.trim();
    const endDate = state.endDate.trim();
    if (!startDate || !endDate) {
      toast.error('Start date and end date are required.');
      return;
    }

    if (endDate <= startDate) {
      toast.error('End date must be after the start date.');
      return;
    }

    const payload = {
      profileId,
      name: trimmedName,
      dosage: state.dosage.trim() || undefined,
      frequency: state.frequency.trim() || undefined,
      prescribingDoctor: state.prescribingDoctor.trim() || undefined,
      pharmacy: state.pharmacy.trim() || undefined,
      refillDate: state.refillDate.trim() || undefined,
      startAt: localDateToDateTime(startDate),
      endAt: localDateToDateTime(endDate, true),
      refillsRemaining,
      prescriptionNumber: state.prescriptionNumber.trim() || undefined,
      notes: state.notes.trim() || undefined,
      isActive: state.isActive,
      needsReview: state.needsReview,
    };

    const createPayload = {
      ...payload,
      uses: state.uses.trim() || undefined,
      sideEffects: state.sideEffects.trim() || undefined,
    };

    try {
      if (mode === 'create') {
        const created = await createMedication(createPayload).unwrap();
        toast.success('Medication saved.');
        router.push(medicationRoutes.detail(created.id));
        return;
      }

      if (!medication) {
        toast.error('Medication record is missing.');
        return;
      }

      const updated = await updateMedication({
        medicationId: medication.id,
        data: payload,
      }).unwrap();

      setState(buildInitialState(updated));
      toast.success('Medication updated.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not save this medication.'));
    }
  }

  async function handleMedicationSelected(name: string) {
    lastDetailsLookupRef.current = name;
    setUnavailableDetails({ uses: false, sideEffects: false });
    setState((current) => ({ ...current, name, uses: '', sideEffects: '' }));
    try {
      const details = await getMedicationDetails(name).unwrap();
      applyMedicationDetails(name, details ?? undefined);
    } catch {
      applyMedicationDetails(name);
      // OpenFDA enrichment is optional; these read-only fields remain blank if unavailable.
    }
  }

  // --- Course length ----------------------------------------------------
  //
  // The form used to demand both dates be typed in. A 30-day course is the unit
  // prescriptions are written and dispensed in, and counting thirty days forward on a
  // calendar is exactly the step people get wrong — so the common lengths are one press,
  // and the dates stay editable for everything else.
  const selectedFrequency = useMemo(
    () => frequencyOptions.find((option) => option.key === selectedFrequencyKey) ?? null,
    [frequencyOptions, selectedFrequencyKey],
  );
  // The server refuses an `end_at` further than this past `start_at`, per frequency, to keep
  // one schedule under roughly 150 generated rows. Showing the cap beats a rejected save.
  const maxScheduleDays = selectedFrequency?.schedulable ? selectedFrequency.maxScheduleDays : null;

  const [durationMode, setDurationMode] = useState<number | 'custom'>(() =>
    // An existing medication's dates may or may not line up with a preset; whichever it is,
    // deriving it means the chip that is highlighted always matches the dates shown.
    medication ? 'custom' : 30,
  );

  const courseDays = useMemo(() => courseLength(state.startDate, state.endDate), [state.endDate, state.startDate]);

  /** The highlighted preset, or null when the dates do not match one. */
  const activeDurationDays = useMemo(() => {
    if (durationMode === 'custom') return courseDays !== null && DURATION_PRESETS.some((preset) => preset.days === courseDays) ? courseDays : null;
    return durationMode;
  }, [courseDays, durationMode]);

  function applyDuration(days: number) {
    setDurationMode(days);
    // Today, if no start date has been chosen yet: a duration with nothing to count from
    // would otherwise silently do nothing.
    const start = state.startDate || toDateInputValue(new Date());
    setState((current) => ({ ...current, startDate: start, endDate: addDaysToDateInput(start, days - 1) }));
  }

  function handleStartDateChange(value: string) {
    setState((current) => ({
      ...current,
      startDate: value,
      // Moving the start of a fixed-length course moves its end with it. Under a custom
      // length the end date is the thing that was chosen, so it stays put.
      endDate: typeof durationMode === 'number' && value ? addDaysToDateInput(value, durationMode - 1) : current.endDate,
    }));
  }

  // A frequency change can put the course past that frequency's cap — switching a 90-day
  // course from daily to four-times-daily, for instance. Shortening it silently would throw
  // away a date the user chose, so the warning under the end date says so instead and the
  // server has the final word.

  const labelClass = 'mb-1.5 block text-sm font-medium text-[#2d4a38]';
  const hintClass = 'mt-1.5 text-xs leading-5 text-[#5C6D5F]';
  const isEdit = mode === 'edit';

  // One form for both modes. Create and edit were two blocks of markup in two different
  // visual languages, and the create branch was missing the Notes field even though its
  // payload already sent `notes` — so a note typed on import could never be edited there.
  // The headings and labels are the ones that were already in use; only the shell changed.
  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
        <h2 className="text-lg font-bold text-[#1A2E22]">Medication basics</h2>
        <p className="mt-1 text-sm text-[#789087]">What it is, how much, and how often.</p>

        <div className="mt-5 space-y-5">
          <div>
            <label className={labelClass} htmlFor="med-name">
              Medication name <span className="text-[#b85a2c]">*</span>
            </label>
            <MedicationNameCombobox
              id="med-name"
              value={state.name}
              onChange={setMedicationName}
              onSelected={handleMedicationSelected}
              disabled={busy}
              className={fieldClass}
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="med-dosage">
                Dosage
              </label>
              <input
                id="med-dosage"
                value={state.dosage}
                onChange={(event) => setField('dosage', event.target.value)}
                className={fieldClass}
                placeholder="e.g. 10 mg"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="med-frequency">
                Frequency
              </label>
              <ThemedSelect
                id="med-frequency"
                ariaLabel="Frequency"
                value={selectedFrequencyKey}
                options={frequencySelectOptions}
                onChange={(value) => setField('frequency', value)}
                disabled={busy}
                variant="field"
                placeholder="Select frequency..."
                className={fieldClass}
                menuWidth={320}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
        <h2 className="text-lg font-bold text-[#1A2E22]">Course length</h2>
        <p className="mt-1 text-sm text-[#789087]">
          Doses are scheduled between these two dates, so the length of the course is what decides how many
          reminders exist.
        </p>

        <div className="mt-5">
          <p className={labelClass}>Duration</p>
          {/* A 30-day course is how prescriptions are actually written and dispensed, and
              counting 30 days forward on a calendar is exactly the step people get wrong.
              Custom stays available for anything these do not cover. */}
          <div className="flex flex-wrap gap-2">
            {DURATION_PRESETS.map((preset) => {
              const allowed = maxScheduleDays === null || preset.days <= maxScheduleDays;
              return (
                <button
                  key={preset.days}
                  type="button"
                  aria-pressed={activeDurationDays === preset.days}
                  disabled={!allowed}
                  title={allowed ? undefined : `${selectedFrequency?.label ?? 'This frequency'} can be scheduled for at most ${maxScheduleDays} days.`}
                  onClick={() => applyDuration(preset.days)}
                  className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                    activeDurationDays === preset.days
                      ? 'border-[#0B8738] bg-[#0B8738] text-white'
                      : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                  } disabled:cursor-not-allowed disabled:border-[#DCE8E0] disabled:bg-[#F6FAF7] disabled:text-[#A7B5AC]`}
                >
                  {preset.label}
                </button>
              );
            })}
            <button
              type="button"
              aria-pressed={activeDurationDays === null}
              onClick={() => setDurationMode('custom')}
              className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                activeDurationDays === null
                  ? 'border-[#0B8738] bg-[#0B8738] text-white'
                  : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
              }`}
            >
              Custom
            </button>
          </div>
          {maxScheduleDays !== null ? (
            <p className={hintClass}>
              {selectedFrequency?.label} can be scheduled up to {maxScheduleDays} days at a time. Extend the end date
              later to carry on.
            </p>
          ) : selectedFrequency && !selectedFrequency.schedulable ? (
            <p className={hintClass}>
              {selectedFrequency.label} doses are recorded as they happen, so no reminders are generated for this
              course.
            </p>
          ) : (
            <p className={hintClass}>Pick a length, or set the dates yourself.</p>
          )}
        </div>

        <div className="mt-5 grid gap-5 sm:grid-cols-2">
          <div>
            <label className={labelClass} htmlFor="med-start-date">
              Start date <span className="text-[#b85a2c]">*</span>
            </label>
            <input
              id="med-start-date"
              type="date"
              required
              value={state.startDate}
              min={scheduleStartFloor}
              onChange={(event) => handleStartDateChange(event.target.value)}
              className={fieldClass}
            />
          </div>
          <div>
            <label className={labelClass} htmlFor="med-end-date">
              End date <span className="text-[#b85a2c]">*</span>
            </label>
            <input
              id="med-end-date"
              type="date"
              required
              value={state.endDate}
              min={state.startDate || undefined}
              onChange={(event) => {
                // Typing an end date is itself a choice of custom length; leaving the
                // preset highlighted would claim a duration the dates no longer match.
                setDurationMode('custom');
                setField('endDate', event.target.value);
              }}
              className={fieldClass}
            />
            {courseDays !== null ? (
              <p className={hintClass}>
                {courseDays} day{courseDays === 1 ? '' : 's'}
                {maxScheduleDays !== null && courseDays > maxScheduleDays
                  ? ` — longer than the ${maxScheduleDays} days ${selectedFrequency?.label ?? 'this frequency'} allows`
                  : ''}
              </p>
            ) : null}
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
        <h2 className="text-lg font-bold text-[#1A2E22]">Care team &amp; refill planning</h2>
        <p className="mt-1 text-sm text-[#789087]">Keep the doctor, pharmacy, and refill details easy to review.</p>

        <div className="mt-5 space-y-5">
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="med-doctor">
                Prescribing doctor
              </label>
              <input
                id="med-doctor"
                value={state.prescribingDoctor}
                onChange={(event) => setField('prescribingDoctor', event.target.value)}
                className={fieldClass}
                placeholder="Doctor name"
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="med-pharmacy">
                Pharmacy
              </label>
              <input
                id="med-pharmacy"
                value={state.pharmacy}
                onChange={(event) => setField('pharmacy', event.target.value)}
                className={fieldClass}
                placeholder="Pharmacy name"
              />
            </div>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClass} htmlFor="med-refill-date">
                Refill date
              </label>
              <input
                id="med-refill-date"
                type="date"
                value={state.refillDate}
                onChange={(event) => setField('refillDate', event.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass} htmlFor="med-refills-remaining">
                Refills remaining
              </label>
              <input
                id="med-refills-remaining"
                type="number"
                min={0}
                max={99}
                step={1}
                value={state.refillsRemaining}
                onChange={(event) => setField('refillsRemaining', event.target.value)}
                className={fieldClass}
                placeholder="e.g. 3"
              />
              <p className={hintClass}>How many refills are left on this prescription</p>
            </div>
          </div>

          <div>
            <label className={labelClass} htmlFor="med-prescription-number">
              Rx # (Prescription #)
            </label>
            <input
              id="med-prescription-number"
              value={state.prescriptionNumber}
              onChange={(event) => setField('prescriptionNumber', event.target.value)}
              className={fieldClass}
              placeholder="e.g. RX-123456"
              maxLength={120}
            />
            <p className={hintClass}>Optional prescription number from the pharmacy label.</p>
          </div>
        </div>
      </section>

      <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
        <h2 className="text-lg font-bold text-[#1A2E22]">Notes for caregivers</h2>
        <p className="mt-1 text-sm text-[#789087]">
          Capture what the medication is for and any side effects worth watching.
        </p>

        <div className="mt-5 space-y-5">
          <div>
            <label className={labelClass} htmlFor="med-uses">
              Uses
            </label>
            {medicationDetailsState.isFetching ? (
              <p className="mb-1.5 text-xs text-[#5C6D5F]">Loading FDA medication details...</p>
            ) : null}
            <textarea
              id="med-uses"
              rows={4}
              value={state.uses}
              readOnly
              className={readOnlyFieldClass}
              placeholder={unavailableDetails.uses ? unavailableMedicationDetailsPlaceholder : ''}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="med-side-effects">
              Side effects
            </label>
            <textarea
              id="med-side-effects"
              rows={4}
              value={state.sideEffects}
              readOnly
              className={readOnlyFieldClass}
              placeholder={unavailableDetails.sideEffects ? unavailableMedicationDetailsPlaceholder : ''}
            />
          </div>

          <div>
            <label className={labelClass} htmlFor="med-notes">
              Notes
            </label>
            <textarea
              id="med-notes"
              rows={4}
              value={state.notes}
              onChange={(event) => setField('notes', event.target.value)}
              className={fieldClass}
              placeholder="Imported notes, handling instructions, or caregiver context..."
            />
          </div>
        </div>
      </section>

      {isEdit ? (
        <section className="rounded-xl border border-[#DCE8E0] bg-white px-4 py-5 sm:px-6 sm:py-6">
          <h2 className="text-lg font-bold text-[#1A2E22]">Status</h2>
          <p className="mt-1 text-sm text-[#789087]">
            Inactive medications stay in the record but will not appear as currently active.
          </p>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <p className={labelClass}>Medication status</p>
              <div className="flex flex-wrap gap-2">
                {[
                  { label: 'Active', value: true },
                  { label: 'Inactive', value: false },
                ].map((option) => (
                  <button
                    key={option.label}
                    type="button"
                    aria-pressed={state.isActive === option.value}
                    onClick={() => setField('isActive', option.value)}
                    className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                      state.isActive === option.value
                        ? 'border-[#0B8738] bg-[#0B8738] text-white'
                        : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                    }`}
                  >
                    {option.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className={labelClass}>Review marker</p>
              <button
                type="button"
                aria-pressed={state.needsReview}
                onClick={() => setField('needsReview', !state.needsReview)}
                className={`inline-flex min-h-10 items-center rounded-lg border px-4 text-sm font-semibold transition ${
                  state.needsReview
                    ? 'border-[#0B8738] bg-[#0B8738] text-white'
                    : 'border-[#B8D9C2] bg-white text-[#0B8738] hover:bg-[#F1F8F3]'
                }`}
              >
                {state.needsReview ? 'Needs follow-up' : 'No review flag'}
              </button>
            </div>
          </div>
        </section>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs text-[#5c6d5f]">Medication details stay connected to the selected care profile.</p>
          {isEdit && hasUnsavedChanges && !busy ? (
            <p className="mt-1 text-xs font-medium text-[#8b4a24]">You have unsaved changes.</p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          {isEdit && medication ? (
            <Link
              href={medicationRoutes.detail(medication.id)}
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-[#DCE8E0] bg-white px-5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F1F8F3]"
            >
              Back to medication
            </Link>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[#0B8738] px-6 text-sm font-semibold text-white transition hover:bg-[#08712F] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy ? 'Saving...' : isEdit ? 'Update medication' : 'Add medication'}
          </button>
        </div>
      </div>
    </form>
  );
}
