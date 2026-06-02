'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { appendCompletedOnboardingStep, onboardingRoutes } from '@/lib/onboarding';
import { medicationRoutes } from '@/lib/routes';
import { useCreateMedicationMutation } from '@/store/api/medicationsApi';
import { OnboardingCard } from './onboarding-card';
import { OnboardingLoadingCard } from './onboarding-loading-card';
import { useOnboardingStep } from './use-onboarding-step';

type MedicationDraft = {
  name: string;
  dosage: string;
  frequency: string;
};

const emptyMedication: MedicationDraft = {
  name: '',
  dosage: '',
  frequency: '',
};

const frequencyOptions = ['', 'Once daily', 'Twice daily', 'Three times daily', 'Every 8 hours', 'As needed', 'Weekly'];

export function MedicationStepForm() {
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

  function finishFlow(medicationState: 'created' | 'skipped') {
    saveStateInBackground(
      {
        currentStep: 'done',
        lastRoute: `${onboardingRoutes.done}?profileId=${encodeURIComponent(profileId)}&medication=${medicationState}`,
        completedSteps: appendCompletedOnboardingStep(state.guideProgress?.completedSteps, 'medication'),
      },
      'We could not save your onboarding progress right now.',
    );

    router.push(
      `${onboardingRoutes.done}?profileId=${encodeURIComponent(profileId)}&profile=created&medication=${medicationState}`,
    );
  }

  async function handleContinue() {
    setError(null);
    const rows = medications
      .map((item) => ({
        name: item.name.trim(),
        dosage: item.dosage.trim(),
        frequency: item.frequency.trim(),
      }))
      .filter((item) => item.name.length > 0);

    try {
      for (const row of rows) {
        await createMedication({
          profileId,
          name: row.name,
          dosage: row.dosage || undefined,
          frequency: row.frequency || undefined,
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
      step={6}
      title="Add current medications"
      description="Start with what is active today. You can add more later, import from another source, or skip this step for now."
      footer={
        <div className="space-y-3">
          <button
            type="button"
            onClick={handleContinue}
            disabled={pending}
            className="inline-flex min-h-[48px] w-full items-center justify-center rounded-full bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:cursor-wait disabled:opacity-75"
          >
            {pending ? 'Saving medications...' : 'Finish setup'}
          </button>
          <button
            type="button"
            onClick={() => finishFlow('skipped')}
            className="block w-full text-center text-sm text-[#5C6D5F] transition hover:text-[#1A2E22]"
          >
            Skip for now
          </button>
          <button
            type="button"
            onClick={() => router.push(`${onboardingRoutes.healthInfo}?profileId=${encodeURIComponent(profileId)}`)}
            className="block w-full text-center text-sm font-medium text-[#45785A] transition hover:text-[#1A2E22]"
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
          <article key={index} className="rounded-2xl border border-[#E8E0D8] bg-[#fcfaf7] p-4">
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
                <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={`onboarding-med-name-${index}`}>
                  Medication name
                </label>
                <input
                  id={`onboarding-med-name-${index}`}
                  type="text"
                  value={medication.name}
                  onChange={(event) => {
                    const next = [...medications];
                    next[index] = { ...next[index], name: event.target.value };
                    setMedications(next);
                  }}
                  className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                  placeholder="e.g. Metformin"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={`onboarding-med-dose-${index}`}>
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
                    className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                    placeholder="e.g. 500 mg"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]" htmlFor={`onboarding-med-frequency-${index}`}>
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
                    className="w-full rounded-xl border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1A2E22] outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                  >
                    {frequencyOptions.map((option) => (
                      <option key={option || 'empty'} value={option}>
                        {option || 'Select...'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </article>
        ))}

        {medications.length < 5 ? (
          <button
            type="button"
            onClick={() => setMedications([...medications, { ...emptyMedication }])}
            className="text-sm font-semibold text-[#4A7A5C] transition hover:text-[#1A2E22]"
          >
            + Add another medication
          </button>
        ) : null}

        <p className="text-xs text-[#8A9A8D]">
          Prefer to do this later? You can still manage medications any time from the{' '}
          <Link href={medicationRoutes.list} className="font-semibold text-[#45785A] underline decoration-[#45785A]/30 underline-offset-4">
            medications page
          </Link>
          .
        </p>
      </div>
    </OnboardingCard>
  );
}
