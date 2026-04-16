import { OnboardingLayout } from '@/components/onboarding/onboarding-layout'
import { OnboardingProfileStepForm } from '@/components/onboarding/profile-step-form'

export default function OnboardingProfilePage() {
  return (
    <OnboardingLayout
      step={2}
      title="Who are you caring for?"
      description="Tell us about your loved one. You can always update this later."
      primaryLabel="Save & Continue →"
      primaryFormId="onboarding-profile-form"
      backHref="/onboarding/welcome"
      skipHref="/onboarding/medication?profile=skipped"
      skipLabel="Skip for now"
    >
      <p className="mb-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#8A9A8D]">Step 1 of 3</p>
      <OnboardingProfileStepForm />
    </OnboardingLayout>
  )
}
