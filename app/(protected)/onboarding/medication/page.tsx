import { OnboardingLayout } from '@/components/onboarding/onboarding-layout'
import { OnboardingMedicationStepForm } from '@/components/onboarding/medication-step-form'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function OnboardingMedicationPage({ searchParams }: Props) {
  const params = await searchParams
  const profileId = readParam(params.profileId)?.trim() ?? ''
  const profileState = readParam(params.profile)?.trim() || (profileId ? 'created' : 'skipped')
  const skipCircleHref = `/onboarding/circle${
    profileId
      ? `?profileId=${encodeURIComponent(profileId)}&profile=${encodeURIComponent(profileState)}&medication=skipped`
      : `?profile=${encodeURIComponent(profileState)}&medication=skipped`
  }`

  if (!profileId) {
    return (
      <OnboardingLayout
        step={3}
        title="Add a medication"
        description="Start with the most important one — you can add more later."
        primaryLabel="Continue to next step →"
        primaryHref={skipCircleHref}
        backHref="/onboarding/profile"
        skipHref={skipCircleHref}
        skipLabel="Skip for now"
      >
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Step 2 of 3</p>
        <div className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4 text-sm text-[#5C6D5F]">
          <p className="font-medium text-[#1A2E22]">You skipped the profile step.</p>
          <p className="mt-1">You can add medications from the dashboard after setup.</p>
        </div>
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout
      step={3}
      title="Add a medication"
      description="Start with the most important one — you can add more later."
      primaryLabel="Save & Continue →"
      primaryFormId="onboarding-medication-form"
      backHref="/onboarding/profile"
      skipHref={skipCircleHref}
      skipLabel="Skip for now"
    >
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Step 2 of 3</p>
      <OnboardingMedicationStepForm profileId={profileId} />
    </OnboardingLayout>
  )
}
