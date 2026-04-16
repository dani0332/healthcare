import { OnboardingLayout } from '@/components/onboarding/onboarding-layout'
import { OnboardingCircleStepForm } from '@/components/onboarding/circle-step-form'

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value
}

export default async function OnboardingCirclePage({ searchParams }: Props) {
  const params = await searchParams
  const profileId = readParam(params.profileId)?.trim() ?? ''
  const profileState = readParam(params.profile)?.trim() || (profileId ? 'created' : 'skipped')
  const medicationState = readParam(params.medication)?.trim() || 'skipped'

  const completeHref = `/onboarding/complete?profile=${encodeURIComponent(profileState)}&medication=${encodeURIComponent(
    medicationState,
  )}&circle=skipped${profileId ? `&profileId=${encodeURIComponent(profileId)}` : ''}`

  if (!profileId) {
    return (
      <OnboardingLayout
        step={4}
        title="Invite your care circle"
        description="Add a family member or caregiver so you're not doing this alone."
        primaryLabel="Continue to finish →"
        primaryHref={completeHref}
        backHref="/onboarding/medication"
        skipHref={completeHref}
        skipLabel="Skip for now"
      >
        <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Step 3 of 3</p>
        <div className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4 text-sm text-[#5C6D5F]">
          <p className="font-medium text-[#1A2E22]">Profile is required for invitations.</p>
          <p className="mt-1">You can invite your care circle from the dashboard later.</p>
        </div>
      </OnboardingLayout>
    )
  }

  return (
    <OnboardingLayout
      step={4}
      title="Invite your care circle"
      description="Add a family member or caregiver so you're not doing this alone."
      primaryLabel="Send invite & finish →"
      primaryFormId="onboarding-circle-form"
      backHref={`/onboarding/medication?profileId=${encodeURIComponent(profileId)}&profile=${encodeURIComponent(
        profileState,
      )}`}
      skipHref={completeHref}
      skipLabel="Skip for now"
    >
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Step 3 of 3</p>
      <OnboardingCircleStepForm
        profileId={profileId}
        profileState={profileState}
        medicationState={medicationState}
      />
    </OnboardingLayout>
  )
}
