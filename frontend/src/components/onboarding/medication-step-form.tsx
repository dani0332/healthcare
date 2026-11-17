'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { appendCompletedOnboardingStep, getOnboardingStepCount, onboardingRoutes } from '@/lib/onboarding';
import { medicationRoutes } from '@/lib/routes';
import { useCreateMedicationMutation } from '@/store/api/medicationsApi';
import { MedicationNameCombobox } from '@/components/medications/medication-name-combobox';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';

type MedicationDraft = {
  name: string;
  dosage: string;
  frequency: string;
  startDate: string;
  endDate: string;
};

const emptyMedication: MedicationDraft = {
  name: '',
  dosage: '',
  frequency: '',
  startDate: '',
  endDate: '',
};

const frequencyOptions = ['', 'Once daily', 'Twice daily', 'Three times daily', 'Every 8 hours', 'As needed', 'Weekly'];

export function MedicationStepForm() {
  // 'en-CA' gives YYYY-MM-DD in local time; toISOString would give UTC's date, which is
  // the previous day for anyone west of Greenwich in the evening.
  const todayDateValue = new Date().toLocaleDateString('en-CA');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { state, isLoading, isSaving, saveStateInBackground } = useOnboardingStep('medication', onboardingRoutes.medication);
  const [createMedication, createMedicationMeta] = useCreateMedicationMutation();
  const [medications, setMedications] = useState<MedicationDraft[]>([{ ...emptyMedication }]);
  const [error, setError] = useState<string | null>(null);

  const profileId = useMemo(
    () => searchParams.get('profileId') ?? state?.latestProfile?.id ?? null,
    [searchParams, state?.latestProfile?.id],
  );

  if (isLoading || !state) {
    return <OnboardingLoadingCard />;
  }

  if (!profileId) {
    router.replace(onboardingRoutes.profile);
    return <OnboardingLoadingCard title="Returning to profile setup..." />;
  }

  const pending = isSaving || createMedicationMeta.isLoading;
  const isSelf = state.preferences?.mode === 'self';

  function finishFlow(medicationState: 'created' | 'skipped') {
    const nextRoute = isSelf
      ? `${onboardingRoutes.done}?profileId=${encodeURIComponent(profileId)}&profile=created&medication=${medicationState}`
      : `${onboardingRoutes.circle}?profileId=${encodeURIComponent(profileId)}&profile=created&medication=${medicationState}`;

    saveStateInBackground(
      {
        currentStep: isSelf ? 'done' : 'circle',
        lastRoute: nextRoute,
        completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'medication'),
      },
      'We could not save your onboarding progress right now.',
    );

    router.push(nextRoute);
  }

  async function handleContinue() {
    setError(null);
    const rows = medications
      .map((item) => ({
        name: item.name.trim(),
        dosage: item.dosage.trim(),
        frequency: item.frequency.trim(),
        startDate: item.startDate.trim(),
        endDate: item.endDate.trim(),
      }))
      .filter((item) => item.name.length > 0);

    if (rows.length === 0) {
      setError('Please enter a medication name, or choose Skip for now.');
      return;
    }

    const invalidRow = rows.find((row) => !row.frequency || !row.startDate || !row.endDate);
    if (invalidRow) {
      setError('Medication name, frequency, start date, and end date are required.');
      return;
    }

    const invalidDateRange = rows.find((row) => row.endDate <= row.startDate);
    if (invalidDateRange) {
      setError('End date must be after the start date.');
      return;
    }

    try {
      for (const row of rows) {
        await createMedication({
          profileId,
          name: row.name,
          dosage: row.dosage || undefined,
          frequency: row.frequency || undefined,
          startAt: row.startDate ? `${row.startDate}T00:00:00` : undefined,
          endAt: row.endDate ? `${row.endDate}T23:59:59` : undefined,
        }).unwrap();
      }

      finishFlow(rows.length > 0 ? 'created' : 'skipped');
    } catch {
      setError('We could not save the medication setup right now.');
      toast.error('We could not save the medication setup right now.');
    }
  }

  return (
    <OnboardingCard
      step={4}
      totalSteps={getOnboardingStepCount(state.preferences?.mode)}
      referenceStepper
      title="Add current medications"
      description="Start with what is active today. You can add more later, import from another source, or skip this step for now."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={pending}
            className="inline-flex min-h-[54px] w-full items-center justify-center rounded-[8px] bg-[#108135] px-6 py-3 text-base font-semibold text-white transition hover:bg-[#087a2f] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Saving medications...' : 'Finish setup'}
          </button>
          <button
            type="button"
            onClick={() => finishFlow('skipped')}
            className="block w-full text-center text-base text-[#1A2E22] transition hover:text-[#108135]"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={() => router.push(`${onboardingRoutes.profile}?profileId=${encodeURIComponent(profileId)}${isSelf ? '&mode=self' : ''}`)}
            className="block w-full text-center text-sm font-medium text-[#315C42] transition hover:text-[#1A2E22]"
          >
            Back
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {error ? (
          <p className="rounded-xl border border-[#c45c4a]/30 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{error}</p>
        ) : null}

        {medications.map((medication, index) => (
          <article key={index} className="rounded-[10px] border border-[#dfe5e1] bg-white p-6">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-[#1A2E22]">Medication {index + 1}</p>
              {medications.length > 1 ? (
                <button
                  type="button"
                  onClick={() => setMedications(medications.filter((_, rowIndex) => rowIndex !== index))}
                  className="text-[#5C6D5F] transition hover:text-[#1A2E22]"
                >
                  Remove
                </button>
              ) : null}
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor={`onboarding-med-name-${index}`}>
                  Medication Name
                </label>
                <MedicationNameCombobox
                  id={`onboarding-med-name-${index}`}
                  value={medication.name}
                  disabled={pending}
                  onChange={(value) => {
                    const next = [...medications];
                    next[index] = { ...next[index], name: value };
                    setMedications(next);
                  }}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor={`onboarding-med-dose-${index}`}>
                    Dosage
                  </label>
                  <input
                    id={`onboarding-med-dose-${index}`}
                    type="text"
                    value={medication.dosage}
                    onChange={(event) => {
                      const next = [...medications];
                      next[index] = { ...next[index], dosage: event.target.value };
                      setMedications(next);
                    }}
                    className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
                    placeholder="e.g. 500 mg"
                  />
                </div>

                <div>
                  <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor={`onboarding-med-frequency-${index}`}>
                    Frequency
                  </label>
                  <select
                    id={`onboarding-med-frequency-${index}`}
                    value={medication.frequency}
                    onChange={(event) => {
                      const next = [...medications];
                      next[index] = { ...next[index], frequency: event.target.value };
                      setMedications(next);
                    }}
                    className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
                  >
                    {frequencyOptions.map((option) => (
                      <option key={option || 'empty'} value={option}>
                        {option || 'Select...'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {(['startDate', 'endDate'] as const).map((field) => (
                  <div key={field}>
                    <label className="mb-2 block text-sm font-semibold text-[#1A2E22]" htmlFor={`onboarding-med-${field}-${index}`}>
                      {field === 'startDate' ? 'Start Date' : 'End Date'}
                    </label>
                    <input
                      id={`onboarding-med-${field}-${index}`}
                      type="date"
                      value={medication[field]}
                      // Every medication added here is a new schedule, and the server will
                      // not accept one starting in the past. Without a floor the date is
                      // selectable and only rejected on save, which is where this was
                      // being reported.
                      min={field === 'startDate' ? todayDateValue : medication.startDate || todayDateValue}
                      onChange={(event) => {
                        const next = [...medications];
                        next[index] = { ...next[index], [field]: event.target.value };
                        setMedications(next);
                      }}
                      className="w-full rounded-[8px] border border-[#dfe5e1] bg-white px-5 py-4 text-sm text-[#1A2E22] outline-none ring-[#108135]/20 focus:border-[#108135] focus:ring-2"
                    />
                  </div>
                ))}
              </div>
            </div>
          </article>
        ))}

        {medications.length < 5 ? (
          <button
            type="button"
            onClick={() => setMedications([...medications, { ...emptyMedication }])}
            className="text-sm font-semibold text-[#315C42] transition hover:text-[#1A2E22]"
          >
            + Add another medication
          </button>
        ) : null}

        <p className="text-xs text-[#8A9A8D]">
          Prefer to do this later? You can still manage medications any time from the{' '}
          <Link href={medicationRoutes.list} className="font-semibold text-[#315C42] underline decoration-[#315C42]/30 underline-offset-4">
            medications page
          </Link>
          .
        </p>
      </div>
    </OnboardingCard>
  );
}
